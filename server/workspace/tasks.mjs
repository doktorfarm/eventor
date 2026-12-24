// Publication Workspace: ochrona przed danymi osobowymi i zadania pisarskie AI (biała lista).

const PII = [/\b\d{11}\b/, /[\w.+-]+@[\w-]+\.[\w.]+/, /(\+48[\s-]?)?\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/];
export const containsPII = value => PII.some(re => re.test(JSON.stringify(value)));

/* ---------- Zadania AI (biała lista) ---------- */
export const WRITER_SYSTEM = `Jesteś asystentem redakcyjnym w aplikacji Publication Workspace, pomagającym studentom, doktorantom i badaczom pisać prace naukowe z medycyny.
Zasady, których przestrzegasz zawsze:
- Opierasz się WYŁĄCZNIE na liczbach i faktach podanych w danych wejściowych. Nie wymyślasz wartości p, przedziałów ufności, testów ani wyników, których nie podano. Jeśli czegoś brakuje, piszesz to wprost w nawiasie kwadratowym, np. [uzupełnij: wartość p].
- Statystyki zostały już policzone przez aplikację – nie przeliczasz ich ponownie i nie zmieniasz.
- Piszesz rzeczowym, akademickim stylem, bez przesady i bez słów oceniających typu „przełomowy”.
- Nie formułujesz wniosków przyczynowych z danych obserwacyjnych.
- Zwracasz sam tekst do wklejenia (akapity oddzielone pustą linią), bez nagłówków, list i komentarzy do użytkownika.`;

const TASKS = {
  results: d => `Napisz 1–2 akapity do sekcji „Wyniki” w języku ${d.language === 'en' ? 'angielskim' : 'polskim'} na podstawie poniższej analizy. Odwołaj się do ryciny jako „Rycina ${d.figure || 1}”.`,
  discussion: d => `Na podstawie wyników poniższych analiz zaproponuj 2 krótkie akapity do sekcji „Dyskusja” w języku ${d.language === 'en' ? 'angielskim' : 'polskim'}: (1) interpretacja głównego wyniku, (2) ograniczenia badania wynikające z danych (np. liczebność, charakter retrospektywny). Tam, gdzie należy porównać wyniki z literaturą, wstaw [porównaj z literaturą: …] zamiast cytować źródła.`,
};

function sanitizeAnalysis(a) {
  // Akceptujemy tylko znane pola zbiorcze – wszystko inne jest odrzucane.
  const str = (v, n = 300) => String(v ?? '').slice(0, n);
  return {
    title: str(a.title), chartTitle: str(a.chartTitle), n: Number(a.n) || 0,
    table: { head: (a.table?.head || []).slice(0, 8).map(h => str(h, 60)), rows: (a.table?.rows || []).slice(0, 20).map(r => r.slice(0, 8).map(c => str(c, 60))) },
    summary: str(a.summary, 600),
  };
}

export function writingPrompt(task, body) {
  const meta = { projectTitle: String(body.projectTitle || '').slice(0, 200), material: String(body.material || '').slice(0, 120), language: body.language === 'en' ? 'en' : 'pl', figure: Number(body.figure) || 1 };
  const analyses = (Array.isArray(body.analyses) ? body.analyses : []).slice(0, 8).map(sanitizeAnalysis);
  if (!analyses.length) throw Object.assign(new Error('Brak analiz do opisania.'), { status: 400 });
  const data = { projekt: meta.projectTitle, material: meta.material, analizy: analyses };
  return `${TASKS[task](meta)}\n\n<dane_zbiorcze>\n${JSON.stringify(data, null, 2)}\n</dane_zbiorcze>`;
}
