import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, Plus, Search, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addCircleMember,
  createCircle,
  decideCircleApplication,
  listCircleApplications,
  listCircles,
  setCircleManager,
  setCircleRecruitment,
  submitCircleApplication,
} from '../lib/firestoreService';
import { canManageCircle, circlePagePath } from '../lib/circlePage';
import { GUMED_CIRCLES } from '../data/registration';
import { CircleRoleRequests, MyCircleRole } from './CircleRoles';
import { CirclePageEditor } from './CirclePageEditor';
import type { CircleApplication, ScientificCircle } from '../types';
import { locale, t } from '../lib/i18n';

export const CirclesModule: React.FC = () => {
  const { user, profile, isAdmin } = useAuth();
  const [circles, setCircles] = useState<ScientificCircle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'mine'>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [acronym, setAcronym] = useState('');
  const [faculty, setFaculty] = useState(profile?.faculty || t('Wydział Elektroniki i Technik Informacyjnych'));
  const [supervisor, setSupervisor] = useState('');
  const [description, setDescription] = useState('');
  const [annualBudgetPln, setAnnualBudgetPln] = useState('35000');
  const [submitting, setSubmitting] = useState(false);

  // Recruitment modal / drawer state
  const [selectedCircle, setSelectedCircle] = useState<ScientificCircle | null>(null);
  const [applications, setApplications] = useState<CircleApplication[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [motivation, setMotivation] = useState('');
  const [skills, setSkills] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const [editedPageId, setEditedPageId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const items = await listCircles();
      setCircles(items);
      return items;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData().then((items) => {
      // A public page links here with the id of its circle: `#/circles/{id}`.
      const wanted = items.find((c) => c.id === window.location.hash.split('/')[2]);
      if (wanted) void openCircleRecruitment(wanted);
    });
  }, []);

  const openCircleRecruitment = async (circle: ScientificCircle) => {
    setSelectedCircle(circle);
    setStatusMessage(null);
    if (!user) return;
    setLoadingApps(true);
    try {
      const canManage = canManageCircle(circle, user.uid, isAdmin);
      const apps = await listCircleApplications(circle.id, user.uid, canManage);
      setApplications(apps);
    } finally {
      setLoadingApps(false);
    }
  };

  const handleCreateCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim() || !acronym.trim()) return;
    setSubmitting(true);
    try {
      const circleId = await createCircle(user.uid, {
        name,
        acronym: acronym.toUpperCase(),
        faculty,
        supervisor: supervisor || t('dr hab. Opiekun Naukowy'),
        description: description.length >= 10 ? description : t('{0} — działalność badawcza i studencka.', name),
        annualBudgetPln: Number(annualBudgetPln) || 0,
        recruitmentOpen: true,
      }, isAdmin);
      setName('');
      setAcronym('');
      setSupervisor('');
      setDescription('');
      setShowCreateForm(false);
      await loadData();
      // The next step of a new account is its page.
      setEditedPageId(circleId);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedCircle || motivation.trim().length < 10) return;
    setSubmitting(true);
    try {
      await submitCircleApplication(selectedCircle.id, user.uid, {
        applicantName: profile?.displayName || user.displayName || 'Student',
        faculty: profile?.faculty || t('Wydział Akademicki'),
        motivation,
        skills,
      });
      setMotivation('');
      setSkills('');
      await openCircleRecruitment(selectedCircle);
      setStatusMessage(t('Zgłoszenie rekrutacyjne zostało wysłane do opiekuna koła (+30 XP).'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (app: CircleApplication, decision: 'approved' | 'rejected') => {
    if (!selectedCircle) return;
    await decideCircleApplication(selectedCircle.id, app.id, decision);
    if (decision === 'approved') {
      await addCircleMember(selectedCircle.id);
      await loadData();
    }
    await openCircleRecruitment(selectedCircle);
  };

  const toggleRecruitment = async (circle: ScientificCircle) => {
    await setCircleRecruitment(circle, !circle.recruitmentOpen);
    const items = await loadData();
    setSelectedCircle((open) => items.find((c) => c.id === open?.id) ?? null);
  };

  const toggleManager = async (app: CircleApplication, isManager: boolean) => {
    if (!selectedCircle) return;
    await setCircleManager(selectedCircle.id, app.applicantId, isManager);
    const items = await loadData();
    setSelectedCircle((open) => items.find((c) => c.id === open?.id) ?? null);
  };

  const filtered = circles.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.acronym.toLowerCase().includes(search.toLowerCase()) ||
      c.faculty.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filterMode === 'open') return c.recruitmentOpen;
    if (filterMode === 'mine') return canManageCircle(c, user?.uid, false);
    return true;
  });

  // The panel is below the list, so bring it into view when it opens.
  const openPanelId = selectedCircle?.id;
  useEffect(() => {
    if (openPanelId) panelRef.current?.scrollIntoView({ block: 'center' });
  }, [openPanelId]);

  const editedCircle = circles.find((c) => c.id === editedPageId);
  if (editedCircle) {
    return (
      <CirclePageEditor
        key={editedCircle.id}
        circle={editedCircle}
        onClose={() => setEditedPageId(null)}
        onSaved={async () => void (await loadData())}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {t('Koła Naukowe i Nabór Członków')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('Rejestr aktywnych kół naukowych uczelni, nadzór nad budżetem rocznym oraz obsługa zgłoszeń studenckich.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showCreateForm ? t('Zamknij formularz') : t('Załóż konto koła')}
        </button>
      </div>

      <MyCircleRole
        circles={circles}
        onCreateAccount={(circleName) => {
          setName(circleName);
          setShowCreateForm(true);
        }}
      />
      {circles
        .filter((c) => c.ownerId === user?.uid && c.status === 'active')
        .map((c) => <CircleRoleRequests key={c.id} circle={c} onChange={async () => void (await loadData())} />)}

      <datalist id="kola-konto">
        {GUMED_CIRCLES.map((circle) => <option key={circle} value={circle} />)}
      </datalist>

      {/* Create Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateCircle}
          className="bg-white dark:bg-card rounded-xl p-6 space-y-5"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t('Nowe konto koła')}
          </h2>
          {!isAdmin && (
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-[70ch]">
              {t('Konto zakładasz w imieniu koła i zostajesz jego właścicielem. Administrator je zatwierdzi, a w tym czasie możesz przygotować stronę wizytówkę.')}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 md:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Pełna nazwa koła')}</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                list="kola-konto"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('np. Koło Naukowe Fotoniki i Laserów')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Akronim')}</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={20}
                value={acronym}
                onChange={(e) => setAcronym(e.target.value)}
                placeholder={t('np. KNFL')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Wydział')}</span>
              <input
                type="text"
                required
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Opiekun naukowy')}</span>
              <input
                type="text"
                required
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                placeholder={t('dr hab. inż. Jan Kowalski')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Budżet roczny (PLN)')}</span>
              <input
                type="number"
                min={0}
                value={annualBudgetPln}
                onChange={(e) => setAnnualBudgetPln(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Obszar badawczy i opis działalności')}</span>
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('Opisz realizowane projekty, profil członków oraz cele badawcze koła...')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
            >
              {t('Anuluj')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
            >
              {submitting ? t('Zapisywanie...') : t('Załóż konto')}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Szukaj po nazwie, akronimie lub wydziale...')}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-card text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-card ring-1 ring-slate-200 dark:ring-slate-800 rounded-full max-w-full shrink-0 overflow-x-auto self-start">
          {[
            { id: 'all', label: t('Wszystkie') },
            { id: 'open', label: t('Otwarty nabór') },
            { id: 'mine', label: t('Moje koła') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id as 'all' | 'open' | 'mine')}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Circles Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-card animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-card rounded-xl p-10 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t('Brak zarejestrowanych kół spełniających kryteria')}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            {t('Zarejestruj nowe koło naukowe lub załaduj zestaw startowy uczelni z Pulpitu Naukowca.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((circle) => {
            const pct = circle.annualBudgetPln > 0
              ? Math.min(100, Math.round((circle.spentPln / circle.annualBudgetPln) * 100))
              : 0;
            const canManage = canManageCircle(circle, user?.uid, isAdmin);
            const approved = circle.status === 'active';

            return (
              <article
                key={circle.id}
                className="bg-white dark:bg-card rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {circle.acronym} · {t(circle.faculty)}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                        {circle.name}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        !approved
                          ? 'text-amber-700 dark:text-amber-400'
                          : circle.recruitmentOpen
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-300'
                      }`}
                    >
                      {!approved ? t('Czeka na zatwierdzenie') : circle.recruitmentOpen ? t('Nabór otwarty') : t('Nabór zamknięty')}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {circle.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-300 pt-1">
                    <span>{t('Opiekun:')}{' '}{circle.supervisor}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{circle.membersCount}{' '}{t('członków')}</span>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{t('Wykorzystanie budżetu')}</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {circle.spentPln.toLocaleString(locale())} / {circle.annualBudgetPln.toLocaleString(locale())} PLN ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openCircleRecruitment(circle)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {canManage ? t('Zarządzaj naborem i zgłoszeniami') : t('Aplikuj do koła')}
                    </button>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setEditedPageId(circle.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {circle.pageSlug ? t('Edytuj stronę') : t('Utwórz stronę wizytówkę')}
                      </button>
                    )}

                    {approved && circle.pageSlug && circle.pagePublished && (
                      <a
                        href={circlePagePath(circle.pageSlug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {t('Strona koła')}
                      </a>
                    )}

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void toggleRecruitment(circle)}
                        className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors whitespace-nowrap"
                      >
                        {circle.recruitmentOpen ? t('Zakończ nabór') : t('Otwórz nabór')}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recruitment Panel */}
      {selectedCircle && (
        <section ref={panelRef} className="bg-white dark:bg-card rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Moduł rekrutacji członków')}</p>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {selectedCircle.name} ({selectedCircle.acronym})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCircle(null)}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              {t('Zamknij panel')}
            </button>
          </div>

          {statusMessage && (
            <div className="p-3 text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg">
              {statusMessage}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Apply Form */}
            <form onSubmit={handleApply} className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t('Wyślij zgłoszenie członkowskie')}
              </h3>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('Motywacja i obszary zainteresowań badawczych')}
                </span>
                <textarea
                  required
                  minLength={10}
                  maxLength={800}
                  rows={3}
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  placeholder={t('Napisz, w jakich projektach chcesz uczestniczyć i jakie zagadnienia Cię interesują...')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('Kompetencje (np. Python, CAD, analizy statystyczne, pisanie grantów)')}
                </span>
                <input
                  type="text"
                  maxLength={300}
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder={t('Wymień narzędzia lub doświadczenie laboratoryjne')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
              <button
                type="submit"
                disabled={submitting || !selectedCircle.recruitmentOpen || selectedCircle.status !== 'active'}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-full transition-colors"
              >
                {selectedCircle.status !== 'active'
                  ? t('Konto koła czeka na zatwierdzenie')
                  : selectedCircle.recruitmentOpen
                    ? t('Złóż aplikację')
                    : t('Nabór aktualnie zamknięty')}
              </button>
            </form>

            {/* Applications List */}
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {t('Złożone zgłoszenia (')}{applications.length})
              </h3>
              {loadingApps ? (
                <p className="text-sm text-slate-500 dark:text-slate-300">{t('Wczytywanie zgłoszeń...')}</p>
              ) : applications.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-300">
                  {t('Brak zgłoszeń do wyświetlenia dla tego koła.')}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800">
                  {applications.map((app) => {
                    const canDecide =
                      canManageCircle(selectedCircle, user?.uid, isAdmin) && app.status === 'pending';
                    const isManager = (selectedCircle.managerIds ?? []).includes(app.applicantId);
                    const canAppoint =
                      (selectedCircle.ownerId === user?.uid || isAdmin) &&
                      app.status === 'approved' &&
                      app.applicantId !== selectedCircle.ownerId;
                    return (
                      <div key={app.id} className="py-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-white">
                            {app.applicantName}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              app.status === 'approved'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : app.status === 'rejected'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {isManager
                              ? t('Zarząd koła')
                              : app.status === 'approved'
                              ? t('Przyjęty')
                              : app.status === 'rejected'
                                ? t('Odrzucony')
                                : t('Oczekuje')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-300">{t(app.faculty)} · {app.skills || t('Brak podanych umiejętności')}</p>
                        <p className="text-sm text-slate-700 dark:text-slate-300">{app.motivation}</p>
                        {canAppoint && (
                          <button
                            type="button"
                            onClick={() => void toggleManager(app, !isManager)}
                            className="px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full"
                          >
                            {isManager ? t('Odbierz dostęp do konta koła') : t('Daj dostęp do konta koła')}
                          </button>
                        )}
                        {canDecide && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void handleDecision(app, 'approved')}
                              className="px-3 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-full"
                            >
                              {t('Zaakceptuj członka')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(app, 'rejected')}
                              className="px-3 py-1 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-full"
                            >
                              {t('Odrzuć')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
