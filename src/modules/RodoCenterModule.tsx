import React, { useEffect, useState } from 'react';
import { Bell, Download, ShieldCheck, Trash2, University } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  anonymizeAndEraseUserData,
  getCircleRole,
  listAuditLogs,
  sendSmartNotification,
  updatePrivateRodoAndSSO,
} from '../lib/firestoreService';
import type { AuditLog } from '../types';
import { getLang, setLang, t, type Lang } from '../lib/i18n';

export const RodoCenterModule: React.FC = () => {
  const { user, profile, privatePii, isAdmin, refreshProfile, logout } = useAuth();
  const [studentIndexNumber, setStudentIndexNumber] = useState(privatePii?.studentIndexNumber || '');
  const [universitySystemId, setUniversitySystemId] = useState(privatePii?.universitySystemId || '');
  const [consentProcessing, setConsentProcessing] = useState(privatePii?.rodoConsentProcessing ?? false);
  const [consentNotifications, setConsentNotifications] = useState(privatePii?.rodoConsentNotifications ?? false);
  const [consentAnalytics, setConsentAnalytics] = useState(privatePii?.rodoConsentAnalytics ?? false);
  const [pushEnabled, setPushEnabled] = useState(privatePii?.pushEnabled ?? false);
  const [preferredLanguage, setPreferredLanguage] = useState<Lang>(getLang());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [saving, setSaving] = useState(false);

  // The PL / EN switch at the top changes the same setting.
  const lang = getLang();
  useEffect(() => setPreferredLanguage(lang), [lang]);

  useEffect(() => {
    if (privatePii) {
      setStudentIndexNumber(privatePii.studentIndexNumber || '');
      setUniversitySystemId(privatePii.universitySystemId || '');
      setConsentProcessing(privatePii.rodoConsentProcessing);
      setConsentNotifications(privatePii.rodoConsentNotifications);
      setConsentAnalytics(privatePii.rodoConsentAnalytics);
      setPushEnabled(privatePii.pushEnabled);
    }
  }, [privatePii]);

  const loadLogs = async () => {
    if (!user) return;
    const logs = await listAuditLogs(user.uid, isAdmin);
    setAuditLogs(logs);
  };

  useEffect(() => {
    void loadLogs();
  }, [user?.uid, isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      await updatePrivateRodoAndSSO(user.uid, {
        studentIndexNumber,
        universitySystemId,
        rodoConsentProcessing: consentProcessing,
        rodoConsentNotifications: consentNotifications,
        rodoConsentAnalytics: consentAnalytics,
        pushEnabled,
        preferredLanguage,
      });
      await setLang(preferredLanguage);
      await refreshProfile();
      await loadLogs();
      setSavedNotice(t('Zapisano ustawienia RODO oraz powiązanie z uczelnianym systemem USOS/CAS.'));
    } finally {
      setSaving(false);
    }
  };

  const handleEnableBrowserPush = async () => {
    if (!user) return;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';
      setPushEnabled(granted);
      await updatePrivateRodoAndSSO(user.uid, { pushEnabled: granted });
      if (granted) {
        await sendSmartNotification(
          user.uid,
          t('Powiadomienia Push Aktywne'),
          t('Będziesz otrzymywać inteligentne alerty w czasie rzeczywistym o terminach grantów, rezerwacjach i naborach.'),
          'system',
          'high'
        );
      }
      setSavedNotice(
        granted
          ? t('Powiadomienia push w przeglądarce zostały aktywowane.')
          : t('Przeglądarka zablokowała uprawnienia powiadomień push.')
      );
    }
  };

  const handleExportRodoJson = async () => {
    const circleRole = user ? await getCircleRole(user.uid) : null;
    const payload = {
      exportedAt: new Date().toISOString(),
      regulation: t('RODO / GDPR Art. 20 (Prawo do przenoszenia danych)'),
      publicAcademicProfile: profile,
      isolatedPrivateData: privatePii,
      circleRole,
      auditTrailCount: auditLogs.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `akademiaos-dane-rodo-${user?.uid.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEraseAccount = async () => {
    if (!user) return;
    await anonymizeAndEraseUserData(user.uid, user.email);
    await logout();
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {t('Centrum RODO, Prywatności i Integracji Uczelnianej (USOS / SSO)')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t('Twoje dane osobowe (e-mail, numer indeksu, zgody) są fizycznie odizolowane w chronionej podkolekcji prywatnej dostępnej wyłącznie dla Ciebie i Inspektora Ochrony Danych / Administratora.')}
        </p>
      </div>

      {savedNotice && (
        <div className="p-3.5 text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg">
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white dark:bg-card rounded-xl p-6 space-y-6"
        >
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <University className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              {t('Integracja z systemem uczelnianym (USOS / CAS / LDAP)')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Numer indeksu studenta / pracownika')}</span>
                <input
                  type="text"
                  maxLength={32}
                  value={studentIndexNumber}
                  onChange={(e) => setStudentIndexNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Identyfikator SSO (USOS / CAS ID)')}</span>
                <input
                  type="text"
                  maxLength={64}
                  value={universitySystemId}
                  onChange={(e) => setUniversitySystemId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>
            <label className="block space-y-1.5 max-w-xs">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('Preferowany język interfejsu i powiadomień')}</span>
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as Lang)
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="pl">{t('Polski (PL)')}</option>
                <option value="en">English (EN)</option>
              </select>
            </label>
          </div>

          <div className="space-y-3 pt-5 border-t border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              {t('Zgody na przetwarzanie danych osobowych (RODO)')}
            </h2>
            <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentProcessing}
                onChange={(e) => setConsentProcessing(e.target.checked)}
                className="mt-1 rounded border-slate-300"
              />
              <span>
                <strong>{t('Art. 6 ust. 1 lit. a RODO — Ewidencja akademicka:')}</strong>{' '}{t('Wyrażam zgodę na przetwarzanie moich danych w ramach kół naukowych, projektów grantowych i sprawozdawczości dziekanatu.')}
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentNotifications}
                onChange={(e) => setConsentNotifications(e.target.checked)}
                className="mt-1 rounded border-slate-300"
              />
              <span>
                <strong>{t('Inteligentne powiadomienia push:')}</strong>{' '}{t('Zgoda na otrzymywanie alertów w czasie rzeczywistym o terminach konkursów grantowych, rezerwacjach sal i nowych odcinkach podcastów.')}
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentAnalytics}
                onChange={(e) => setConsentAnalytics(e.target.checked)}
                className="mt-1 rounded border-slate-300"
              />
              <span>
                <strong>{t('Rekomendacje AI i analityka edukacyjna:')}</strong>{' '}{t('Zgoda na dopasowanie rekomendacji grantów i treści badawczych na podstawie mojej dyscypliny naukowej.')}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleEnableBrowserPush()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full"
            >
              <Bell className="w-3.5 h-3.5" />
              {pushEnabled ? t('Push przeglądarki aktywny (Wyślij test)') : t('Włącz powiadomienia Push')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-full disabled:opacity-60"
            >
              {saving ? t('Zapisywanie...') : t('Zapisz ustawienia RODO')}
            </button>
          </div>
        </form>

        {/* RODO Rights Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-card rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t('Realizacja praw osoby, której dane dotyczą')}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('Zgodnie z rozporządzeniem RODO (UE) 2016/679 możesz w dowolnym momencie pobrać kopię swoich danych (Art. 20) lub zażądać ich natychmiastowego usunięcia (Art. 17 — prawo do bycia zapomnianym).')}
            </p>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void handleExportRodoJson()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full"
              >
                <Download className="w-4 h-4" />
                {t('Eksportuj moje dane osobowe (JSON — Art. 20)')}
              </button>

              {!confirmErase ? (
                <button
                  type="button"
                  onClick={() => setConfirmErase(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-full"
                >
                  <Trash2 className="w-4 h-4" />
                  {t('Usuń moje dane osobowe (Art. 17 RODO)')}
                </button>
              ) : (
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-3">
                  <p className="text-xs text-red-800 dark:text-red-300">
                    {t('Czy na pewno chcesz trwale usunąć profil i prywatne dane osobowe z AkademiaOS oraz wylogować sesję?')}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleEraseAccount()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-full"
                    >
                      {t('Potwierdzam usunięcie')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmErase(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {t('Anuluj')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-card rounded-xl p-6 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {t('Rejestr operacji RODO (')}{auditLogs.length})
            </h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-300">{t('Brak zarejestrowanych zmian zgód RODO.')}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 space-y-0.5">
                    <p className="text-xs font-mono text-slate-900 dark:text-slate-100">{log.action}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">{log.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
