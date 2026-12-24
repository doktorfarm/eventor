/* Analiza danych bez zapisywania (etap 5).
   Plik z szablonu jest czytany wyłącznie w pamięci tej karty przeglądarki: nie trafia do serwera,
   do AI ani do localStorage. Zapisać można tylko wyniki zbiorcze (z ukryciem liczności < 5). */

const AN = { pid: null, fileName: '', ds: null, pii: [], group: null, results: null, error: '' };
const anClear = () => { Object.assign(AN, { pid: null, fileName: '', ds: null, pii: [], group: null, results: null, error: '' }); };
let excelLib = null;
function loadExcelJS() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return excelLib ||= new Promise((ok, fail) => { const s = document.createElement('script'); s.src = 'assets/vendor/exceljs-4.4.0.min.js'; s.onload = () => ok(window.ExcelJS); s.onerror = () => { excelLib = null; fail(new Error('Nie udało się wczytać czytnika Excela.')); }; document.head.appendChild(s); });
}
// Wartość komórki ExcelJS → liczba / tekst / Date
function cellValue(v) {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v !== 'object') return v;
  if ('result' in v) return cellValue(v.result);            // formuła
  if (v.richText) return v.richText.map(t => t.text).join('');
  if ('text' in v) return v.text;                          // hiperłącze
  if (v.error) return null;
  return String(v);
}
async function readTable(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const rows = parseCSV(await file.text());
    return { headers: (rows[0] || []).map(h => String(h).trim()), rows: rows.slice(1) };
  }
  if (!name.endsWith('.xlsx')) throw new Error('Obsługiwane formaty: .xlsx (szablon z zakładki Zmienne) i .csv.');
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.getWorksheet('Dane') || wb.worksheets[0];
  if (!ws) throw new Error('Plik nie zawiera arkusza z danymi.');
  const width = ws.getRow(1).cellCount, out = [];
  ws.eachRow({ includeEmpty: false }, row => { const r = []; for (let c = 1; c <= width; c++) r.push(cellValue(row.getCell(c).value)); out[row.number - 1] = r; });
  const headers = (out[0] || []).map(h => String(h ?? '').trim());
  return { headers, rows: out.slice(1).map(r => r || headers.map(() => null)) };
}

async function anLoad(p, file, el) {
  anClear(); AN.pid = p.id; AN.fileName = file.name;
  try {
    const { headers, rows } = await readTable(file);
    if (!headers.length) throw new Error('Pierwszy wiersz pliku musi zawierać nazwy kolumn.');
    const pii = PWData.piiScan(headers, rows);
    if (pii.length) { AN.pii = pii; audit('Odrzucono plik z danymi identyfikującymi (analiza w pamięci)', p.name); return tabAnalysis(p, el); }
    AN.ds = PWData.buildDataset(headers, rows, p.design.variables);
    const exp = p.design.variables.find(v => v.role === 'exposure' && ['binary', 'categorical'].includes(v.type) && AN.ds.cols[v.name]);
    AN.group = exp?.name || null;
    AN.results = PWData.runPlan(AN.ds, p.design.sap);
    audit('Przeanalizowano dane w pamięci przeglądarki (bez zapisu)', `${p.name} · n = ${AN.ds.n}`);
  } catch (e) { AN.error = e.message || String(e); }
  tabAnalysis(p, el);
}

/* ---------- HTML wyników (ekran i dokument) ---------- */
const t1HTML = t => `<table class="t t1"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr class="${r.sub ? 'sub' : ''}"><td>${esc(r.label.trim())}</td>${r.cells.map(c => `<td>${esc(c)}</td>`).join('')}${t.head.at(-1) === 'p' ? `<td>${r.p === undefined ? '' : r.p === null ? '—' : esc(PWStats.fmtP(r.p).replace(/^p = /, ''))}</td>` : ''}</tr>`).join('')}</tbody></table>`;
const resultSentence = r => {
  if (r.status === 'missing') return `${r.outcomeLabel}: ${r.message}`;
  const m = r.result?.main;
  return `${r.outcomeLabel}${r.exposureLabel ? ` wg „${r.exposureLabel}”` : ''}: ${m ? PWData.statLine(m) : 'opis'}${r.result?.effect ? `; ${r.result.effect}` : ''}.`;
};
function describeHTML(res) {
  if (res.describe) { const d = res.describe; return `<span class="hint">n = ${d.n}; średnia ${fmtN(d.mean)} ± ${fmtN(d.sd)}; mediana ${fmtN(d.median)} (${fmtN(d.q1)}–${fmtN(d.q3)})</span>`; }
  if (res.freq) return `<span class="hint">${res.freq.map(f => `${esc(f.label)}: ${esc(f.n)} (${fmtN(f.pct * 100)}%)`).join(' · ')}</span>`;
  return '';
}
const fmtN = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '—';
function resultCard(r) {
  const badge = r.status === 'ok' ? 'b-green' : r.status === 'unsupported' ? 'b-amber' : 'b-gray';
  const lab = { ok: 'Wykonano', unsupported: 'Analiza pomocnicza', missing: 'Nie wykonano' }[r.status];
  const res = r.result || {};
  return `<div class="card mb an-res"><div class="card-h"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge ${r.aim === 'Hipoteza główna' ? 'b-blue' : 'b-purple'}">${esc(r.aim)}</span><b>${esc(r.outcomeLabel)}</b>${r.exposureLabel ? `<span class="hint">wg</span><b>${esc(r.exposureLabel)}</b>` : ''}</div><span class="badge ${badge}">${lab}</span></div>
    <div class="card-b">
      ${r.status === 'missing' ? `<p class="muted" style="margin:0">${esc(r.message)}</p>` : `
      ${res.main ? `<div class="an-stat">${esc(PWData.statLine(res.main))}</div>` : describeHTML(res)}
      ${res.effect ? `<div class="an-eff">${esc(res.effect)}</div>` : ''}
      ${res.groups ? `<div class="table-wrap"><table class="t"><thead><tr><th>Grupa</th><th>n</th><th>Średnia ± SD</th><th>Mediana (IQR)</th></tr></thead><tbody>${res.groups.map(g => `<tr><td>${esc(g.label)}</td><td>${g.n}</td><td>${fmtN(g.mean)} ± ${fmtN(g.sd)}</td><td>${fmtN(g.median)} (${fmtN(g.q1)}–${fmtN(g.q3)})</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${res.table ? `<div class="table-wrap"><table class="t"><thead><tr><th>${esc(r.exposureLabel)} × ${esc(r.outcomeLabel)}</th>${res.table.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${res.table.rows.map((l, i) => `<tr><td>${esc(l)}</td>${res.table.counts[i].map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${res.other ? `<p class="hint" style="margin:8px 0 0">Analiza wrażliwości: ${esc(PWData.statLine(res.other))}</p>` : ''}`}
      ${(r.notes || []).map(n => `<div class="ai-note" style="margin:8px 0 0">${icon('alert')} ${esc(n)}</div>`).join('')}
      <p class="hint" style="margin:8px 0 0">Zaplanowano: ${esc(r.planned || '—')}</p>
    </div></div>`;
}

/* Wyniki zbiorcze do zapisu: bez wierszy pacjentów, z ukryciem liczności < 5 */
function aggregate(p, suppress) {
  const ds = AN.ds;
  return {
    date: nowIso(), n: ds.n, suppressed: suppress, fileName: AN.fileName.replace(/[^\w.\- ]/g, '_'),
    table1: PWData.table1(ds, AN.group, { suppress }),
    results: PWData.runPlan(ds, p.design.sap, { suppress }).map(r => ({ aim: r.aim, status: r.status, text: resultSentence(r), notes: r.notes || [] })),
    quality: { issues: ds.issues.length, missingCols: ds.missing, completeness: ds.completeness.map(c => ({ label: c.label, missing: c.missing })) },
  };
}
function resultsDocHTML(agg) {
  const date = new Date(agg.date).toLocaleDateString('pl-PL');
  return `<p><b>Tabela 1.</b> Charakterystyka badanej grupy (n = ${agg.n}). Dane: ${esc(date)}.${agg.suppressed ? ' Liczności mniejsze niż 5 ukryto (&lt;5).' : ''}</p>${t1HTML(agg.table1)}
    <p><b>Wyniki analiz zaplanowanych w protokole.</b></p><ul>${agg.results.map(r => `<li>${esc(r.aim)} – ${esc(r.text)}${r.notes.length ? ` <i>${esc(r.notes.join(' '))}</i>` : ''}</li>`).join('')}</ul>`;
}
function insertModal(p, agg) {
  const docs = db.publications.filter(x => x.projectId === p.id).map(normPub);
  if (!docs.length) return toast('Najpierw utwórz dokument w zakładce Dokumenty', 'error');
  // Najlepiej pasująca sekcja: wyniki → analiza statystyczna → metodologia
  const PREF = ['wyniki', 'analiza', 'metodologia', 'metodyka', 'koncepcja', 'procedury'];
  const rank = d => { const keys = secsOf(d).map(([k]) => k); const i = PREF.findIndex(k => keys.includes(k)); return i < 0 ? 99 : i; };
  const best = d => PREF.find(k => secsOf(d).some(([x]) => x === k));
  const pick = [...docs].sort((a, b) => rank(a) - rank(b))[0];
  const secOpts = d => { const b = best(d); return secsOf(d).map(([k, l]) => `<option value="${k}" ${k === b ? 'selected' : ''}>${esc(l)}</option>`).join(''); };
  const m = modal({ title: 'Wstaw wyniki do dokumentu', submit: 'Wstaw', body: `
    <div class="field"><label>Dokument</label><select class="input" name="doc" id="insDoc">${docs.map(d => `<option value="${d.id}" ${d === pick ? 'selected' : ''}>${esc(d.title)} · ${esc(docLabel(d))}</option>`).join('')}</select></div>
    <div class="field"><label>Sekcja</label><select class="input" name="sec" id="insSec">${secOpts(pick)}</select></div>
    <p class="hint" style="margin:0">Wstawione zostaną tylko wyniki zbiorcze (Tabela 1 i wyniki testów)${agg.suppressed ? ' z ukryciem liczności &lt; 5' : ''}. Tekst trafi na koniec sekcji.</p>`,
    onSubmit: data => {
      const d = docs.find(x => x.id === data.doc); if (!d) return false;
      d.sections[data.sec] = (d.sections[data.sec] || '') + resultsDocHTML(agg);
      d.updated = nowIso(); audit('Wstawiono wyniki zbiorcze do dokumentu', d.title); save();
      toast('Wstawiono wyniki do dokumentu'); location.hash = `#/publikacje/${d.id}`;
    } });
  $('#insDoc', m.el).onchange = e => { $('#insSec', m.el).innerHTML = secOpts(docs.find(x => x.id === e.target.value)); };
}

/* ---------- Zakładka ---------- */
function tabAnalysis(p, el) {
  if (!window.PWData || !window.PWStats) { el.innerHTML = '<p class="hint">Ładowanie…</p>'; addEventListener('pwlib-ready', () => tabAnalysis(p, el), { once: true }); return; }
  if (AN.pid && AN.pid !== p.id) anClear();
  const d = p.design, saved = d.results;
  const privacy = `<div class="ds-privacy">${icon('shieldCheck')}<div><b>Dane zostają w tej karcie przeglądarki.</b> Plik jest czytany tylko w pamięci – nie trafia na serwer, do asystenta AI ani do pamięci urządzenia. Po odświeżeniu strony lub zamknięciu karty znika. Zapisać możesz wyłącznie wyniki zbiorcze.</div></div>`;
  const noVars = !d.variables.length;
  const drop = `<div class="card mb"><div class="card-h"><h3>${icon('upload')} Wczytaj dane do analizy</h3>${AN.ds || AN.pii.length || AN.error ? `<button class="btn btn-ghost btn-sm" id="anClose">${icon('x')} Zamknij dane</button>` : ''}</div><div class="card-b">
      <div class="gd-note">${icon('users')}<div><b>Pacjentów nie wpisujesz w aplikacji.</b> Wpisz ich w szablonie Excel z zakładki <a href="#/projekty/${p.id}/zmienne">Zmienne (CRF)</a>, a tutaj wczytaj gotowy plik.</div></div>
      ${privacy}
      ${noVars ? `<div class="ai-note">${icon('alert')} Najpierw zdefiniuj zmienne w zakładce <a href="#/projekty/${p.id}/zmienne">Zmienne (CRF)</a> i pobierz z niej szablon Excel – kolumny pliku są dopasowywane do zmiennych projektu.</div>` : `
      <label class="an-drop" id="anDrop"><input type="file" id="anFile" accept=".xlsx,.csv" hidden>${icon('file')}<div><b>${AN.fileName ? esc(AN.fileName) : 'Wybierz plik lub upuść go tutaj'}</b><span class="hint">Szablon .xlsx z zakładki Zmienne (arkusz „Dane”) albo eksport .csv z REDCap</span></div></label>`}
      ${d.sap.length ? '' : `<p class="hint" style="margin:10px 0 0">Plan analizy jest pusty – po wczytaniu zobaczysz Tabelę 1 i raport jakości. Testy pojawią się, gdy utworzysz <a href="#/projekty/${p.id}/plan">plan analizy</a>.</p>`}
    </div></div>`;

  let body = '';
  if (AN.error) body = `<div class="card mb"><div class="card-b"><div class="ai-note">${icon('alert')} ${esc(AN.error)}</div></div></div>`;
  else if (AN.pii.length) body = `<div class="card mb an-block"><div class="card-h"><h3>${icon('lock')} Plik odrzucony – zawiera dane identyfikujące</h3></div><div class="card-b">
      <p style="margin-top:0">Analiza nie została wykonana, a plik nie jest przechowywany. Usuń poniższe kolumny lub wartości w Excelu (zastąp je kodem pacjenta) i wczytaj plik ponownie.</p>
      <div class="table-wrap"><table class="t"><thead><tr><th>Wiersz</th><th>Kolumna</th><th>Powód</th></tr></thead><tbody>${AN.pii.slice(0, 15).map(x => `<tr><td>${x.row}</td><td><code>${esc(x.column)}</code></td><td>${esc(x.reason)}</td></tr>`).join('')}</tbody></table></div>
      ${AN.pii.length > 15 ? `<p class="hint">…oraz ${AN.pii.length - 15} innych.</p>` : ''}
      <p class="hint" style="margin-bottom:0">Treści komórek nie są pokazywane, żeby nie wyświetlać danych identyfikujących.</p></div></div>`;
  else if (AN.ds) {
    const ds = AN.ds, groupable = ds.vars.filter(v => ['binary', 'categorical'].includes(v.type));
    const t1 = PWData.table1(ds, AN.group);
    const okCols = ds.vars.length;
    body = `
    <div class="stats an-sum">
      <div class="card stat"><span class="stat-ico ic-blue">${icon('users')}</span><div><b>${ds.n}</b><span>${plural(ds.n, 'obserwacja', 'obserwacje', 'obserwacji')}</span></div></div>
      <div class="card stat"><span class="stat-ico ic-green">${icon('checkCircle')}</span><div><b>${okCols}</b><span>dopasowane kolumny</span></div></div>
      <div class="card stat"><span class="stat-ico ${ds.issues.length ? 'ic-orange' : 'ic-green'}">${icon('alert')}</span><div><b>${ds.issues.length}</b><span>uwagi do danych</span></div></div>
      <div class="card stat"><span class="stat-ico ${ds.missing.length ? 'ic-orange' : 'ic-green'}">${icon('table')}</span><div><b>${ds.missing.length}</b><span>brakujące kolumny</span></div></div>
    </div>
        <div class="card mb"><div class="card-h"><h3>Tabela 1. Charakterystyka grupy</h3><div class="actions">${groupable.length ? `<select class="input input-sm" id="anGroup"><option value="">Bez podziału</option>${groupable.map(v => `<option value="${v.name}" ${v.name === AN.group ? 'selected' : ''}>wg: ${esc(v.label)}</option>`).join('')}</select>` : ''}</div></div>
          <div class="table-wrap">${t1HTML(t1)}</div>
          <p class="hint" style="padding:0 20px 14px;margin:0">Zmienne ciągłe: średnia ± SD przy rozkładzie zbliżonym do normalnego, w przeciwnym razie mediana (IQR). p: t Welcha / Mann–Whitney, ANOVA / Kruskal–Wallis, chi-kwadrat / Fisher.</p></div>
    <div class="cols">
      <div>
        ${AN.results.length ? `<h3 class="an-h" style="margin-top:0">Analizy z planu</h3>${AN.results.map(resultCard).join('')}` : `<div class="card"><div class="empty">${icon('chart')}<div>Brak analiz w planie. Utwórz <a href="#/projekty/${p.id}/plan">plan analizy</a>, aby zobaczyć wyniki testów.</div></div></div>`}
      </div>
      <div>
        <div class="card mb"><div class="card-h"><h3>${icon('clipboard')} Raport jakości danych</h3></div><div class="card-b">
          ${ds.missing.length ? `<div class="ai-note" style="margin:0 0 10px">${icon('alert')} Brak kolumn: ${ds.missing.map(x => `<code>${esc(x)}</code>`).join(' ')}</div>` : ''}
          ${ds.extra.length ? `<p class="hint" style="margin:0 0 10px">Pominięte kolumny spoza projektu: ${ds.extra.map(x => `<code>${esc(x)}</code>`).join(' ')}</p>` : ''}
          ${ds.issues.length ? `<div class="table-wrap an-issues"><table class="t"><thead><tr><th>Wiersz</th><th>Kolumna</th><th>Uwaga</th></tr></thead><tbody>${ds.issues.slice(0, 60).map(i => `<tr><td>${i.row}</td><td><code>${esc(i.column)}</code></td><td>${esc(i.message)}</td></tr>`).join('')}</tbody></table></div>${ds.issues.length > 60 ? `<p class="hint">…oraz ${ds.issues.length - 60} kolejnych.</p>` : ''}<p class="hint">Numery wierszy jak w Excelu – popraw je w pliku i wczytaj ponownie.</p>` : `<p style="margin:0">${icon('checkCircle', 'ok')} Wartości zgodne z definicjami zmiennych.</p>`}
          <h4 class="an-h4">Kompletność</h4>
          ${ds.completeness.filter(c => c.name !== 'kod_pacjenta').map(c => { const pc = ds.n ? c.n / ds.n * 100 : 0; return `<div class="an-comp"><span>${esc(c.label)}</span><div class="progress"><i style="width:${pc}%"></i></div><b>${fmtN(pc, 0)}%</b></div>`; }).join('')}
        </div></div>
        <div class="card"><div class="card-h"><h3>${icon('download')} Zapisz wyniki zbiorcze</h3></div><div class="card-b">
          <label class="check-row"><input type="checkbox" id="anSup" checked> Ukryj liczności mniejsze niż 5 (&lt;5)</label>
          <p class="hint">Zapisywane są tylko tabele i wyniki testów – bez wierszy pacjentów. Małe liczności mogą pozwolić rozpoznać osobę, dlatego domyślnie są ukrywane.</p>
          <div class="actions" style="justify-content:flex-start"><button class="btn btn-primary btn-sm" id="anSave">${icon('check')} Zapisz w projekcie</button><button class="btn btn-outline btn-sm" id="anIns">${icon('doc')} Wstaw do dokumentu</button></div>
          <p class="hint" style="margin-bottom:0">Pamiętaj: analiza danych pacjentów wymaga zgody komisji bioetycznej i zgody ośrodka – narzędzie tego nie zastępuje.</p>
        </div></div>
      </div>
    </div>`;
  } else if (saved) body = `<div class="card"><div class="card-h"><h3>Zapisane wyniki zbiorcze</h3><div class="actions"><button class="btn btn-outline btn-sm" id="anIns">${icon('doc')} Wstaw do dokumentu</button><button class="btn btn-ghost btn-icon btn-sm" id="anDelSaved" aria-label="Usuń zapisane wyniki">${icon('trash')}</button></div></div>
      <div class="card-b"><p class="hint" style="margin-top:0">Z ${fmtDate(saved.date)} · n = ${saved.n}${saved.suppressed ? ' · liczności &lt;5 ukryte' : ''}. Dane źródłowe nie były zapisywane.</p><div class="sap-text an-saved">${resultsDocHTML(saved)}</div></div></div>`;

  el.innerHTML = drop + body;

  const input = $('#anFile', el), dz = $('#anDrop', el);
  if (input) input.onchange = () => input.files[0] && anLoad(p, input.files[0], el);
  if (dz) {
    dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
    dz.ondragleave = () => dz.classList.remove('over');
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) anLoad(p, f, el); };
  }
  $('#anClose', el)?.addEventListener('click', () => { anClear(); toast('Dane usunięte z pamięci'); tabAnalysis(p, el); });
  $('#anGroup', el)?.addEventListener('change', e => { AN.group = e.target.value || null; tabAnalysis(p, el); });
  $('#anSave', el)?.addEventListener('click', () => {
    d.results = aggregate(p, $('#anSup', el).checked); p.updated = nowIso();
    audit('Zapisano wyniki zbiorcze analizy', `${p.name} · n = ${d.results.n}`); save(); toast('Zapisano wyniki zbiorcze (bez danych pacjentów)');
  });
  $('#anIns', el)?.addEventListener('click', () => insertModal(p, AN.ds ? aggregate(p, $('#anSup', el)?.checked ?? true) : saved));
  $('#anDelSaved', el)?.addEventListener('click', () => { delete d.results; p.updated = nowIso(); save(); tabAnalysis(p, el); });
}
// Opuszczenie projektu / wylogowanie czyści dane z pamięci
addEventListener('hashchange', () => { if (AN.pid && !location.hash.startsWith(`#/projekty/${AN.pid}`)) anClear(); });

if (/^#\/projekty\/[^/]+\/analiza/.test(location.hash) && typeof route === 'function' && document.getElementById('view')) route();
