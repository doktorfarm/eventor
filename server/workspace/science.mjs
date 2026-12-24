// Moduł naukowy – odpowiedniki wtyczek PubMed, ClinicalTrials.gov i weryfikacji źródeł,
// zbudowane na tych samych publicznych źródłach (NCBI E-utilities, Crossref, ClinicalTrials.gov API v2).
// Wyniki są deterministyczne: identyfikatory i metadane pochodzą bezpośrednio z baz, nie z modelu AI.
// Do zewnętrznych usług trafiają wyłącznie frazy wyszukiwania i identyfikatory publikacji.

const UA = 'PublicationWorkspace/0.3 (local research app)';
const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const TIMEOUT = 15000;

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error(`Usługa zewnętrzna odpowiedziała błędem (${r.status}).`), { status: 502 });
  return r.json();
}
const q = s => encodeURIComponent(String(s));

/* ---------- PubMed ---------- */
function formatPubmed(d) {
  const names = (d.authors || []).filter(a => a.authtype === 'Author').map(a => a.name);
  const authors = names.length > 6 ? names.slice(0, 6).join(', ') + ', et al.' : names.join(', ');
  const doi = (d.articleids || []).find(x => x.idtype === 'doi')?.value || null;
  const year = (d.pubdate || d.epubdate || '').slice(0, 4);
  const title = String(d.title || '').replace(/\.$/, '');
  const loc = [d.volume && `${d.volume}${d.issue ? `(${d.issue})` : ''}`, d.pages].filter(Boolean).join(':');
  return {
    pmid: d.uid, title, authors, journal: d.source || '', year, doi,
    types: (d.pubtype || []).slice(0, 3),
    citation: `${authors ? authors.replace(/\.$/, '') + '. ' : ''}${title}. ${d.source || ''}. ${year}${loc ? ';' + loc : ''}.${doi ? ' doi:' + doi + '.' : ''} PMID: ${d.uid}.`,
    url: `https://pubmed.ncbi.nlm.nih.gov/${d.uid}/`,
  };
}
async function pubmedSummaries(ids) {
  if (!ids.length) return [];
  const j = await getJSON(`${EUTILS}/esummary.fcgi?db=pubmed&retmode=json&tool=publication-workspace&id=${ids.map(q).join(',')}`);
  return (j?.result?.uids || []).map(id => j.result[id]).filter(d => d && !d.error).map(formatPubmed);
}
export async function searchPubmed(term, max = 8) {
  const j = await getJSON(`${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&sort=relevance&tool=publication-workspace&retmax=${Math.min(20, max)}&term=${q(term)}`);
  const ids = j?.esearchresult?.idlist || [];
  return { total: Number(j?.esearchresult?.count || 0), items: await pubmedSummaries(ids) };
}

/* ---------- Weryfikacja piśmiennictwa ---------- */
const words = s => new Set(String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{3,}/g) || []);
function titleMatch(refText, title) {
  const t = words(title), r = words(refText);
  if (!t.size) return 0;
  let hit = 0; t.forEach(w => { if (r.has(w)) hit++; });
  return hit / t.size;
}
export async function verifyReferences(refs) {
  const list = refs.slice(0, 40).map((r, i) => {
    const text = String(r.text || '').slice(0, 1000);
    return { id: String(r.id ?? i), text, pmid: text.match(/PMID:?\s*(\d{5,9})/i)?.[1] || null, doi: text.match(/\b(10\.\d{4,9}\/[^\s"<>,;]+[^\s"<>,;.])/)?.[1] || null };
  });
  const byPmid = new Map((await pubmedSummaries([...new Set(list.filter(r => r.pmid).map(r => r.pmid))])).map(x => [x.pmid, x]));
  const out = [];
  for (const r of list) {
    let found = null, source = null;
    if (r.pmid) { found = byPmid.get(r.pmid) || null; source = 'PubMed'; }
    if (!found && r.doi) {
      const j = await getJSON(`https://api.crossref.org/works/${q(r.doi)}`).catch(() => null);
      const m = j?.message;
      if (m) { found = { title: (m.title || [''])[0], journal: (m['container-title'] || [''])[0], year: String(m.issued?.['date-parts']?.[0]?.[0] || ''), doi: m.DOI, url: `https://doi.org/${m.DOI}` }; source = 'Crossref'; }
    }
    let status;
    if (!r.pmid && !r.doi) status = 'no_id';
    else if (!found) status = 'not_found';
    else status = titleMatch(r.text, found.title) >= 0.6 ? 'verified' : 'mismatch';
    out.push({ id: r.id, status, pmid: r.pmid, doi: r.doi, source, found: found && { title: found.title, journal: found.journal, year: found.year, url: found.url } });
  }
  return out;
}

/* ---------- ClinicalTrials.gov ---------- */
export async function searchTrials(term, max = 8) {
  const fields = 'NCTId,BriefTitle,OverallStatus,Phase,EnrollmentCount,StartDate,Condition,LeadSponsorName,StudyType';
  const j = await getJSON(`https://clinicaltrials.gov/api/v2/studies?format=json&countTotal=true&pageSize=${Math.min(20, max)}&fields=${fields}&query.term=${q(term)}`);
  const items = (j?.studies || []).map(s => {
    const p = s.protocolSection || {};
    return {
      nct: p.identificationModule?.nctId, title: p.identificationModule?.briefTitle,
      status: p.statusModule?.overallStatus, start: p.statusModule?.startDateStruct?.date || '',
      phase: (p.designModule?.phases || []).join(', ').replace(/PHASE/g, 'Faza ').replace(/EARLY_Faza /, 'Wczesna faza ') || '—',
      type: p.designModule?.studyType || '', enrollment: p.designModule?.enrollmentInfo?.count ?? null,
      conditions: (p.conditionsModule?.conditions || []).slice(0, 4), sponsor: p.sponsorCollaboratorsModule?.leadSponsor?.name || '',
      url: `https://clinicaltrials.gov/study/${p.identificationModule?.nctId}`,
    };
  });
  return { total: j?.totalCount ?? items.length, items };
}
