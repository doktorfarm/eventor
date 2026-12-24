// Eksport dokumentu do .docx. Przeglądarka zamienia HTML sekcji na proste bloki (bez HTML),
// serwer tylko je waliduje i składa plik – żadnego parsowania HTML po stronie serwera.
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, Footer, PageNumber } from 'docx';

const LIMITS = { sections: 40, blocks: 600, runs: 200, text: 20000, rows: 200, cells: 20 };
const str = (v, max = LIMITS.text) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);

function cleanRuns(runs) {
  if (!Array.isArray(runs)) return [];
  return runs.slice(0, LIMITS.runs).map(r => ({ text: str(r?.text), b: !!r?.b, i: !!r?.i, u: !!r?.u, sup: !!r?.sup, sub: !!r?.sub })).filter(r => r.text);
}
function cleanBlock(b) {
  const t = b?.type;
  if (t === 'p' || t === 'li') return { type: t, runs: cleanRuns(b.runs), ordered: !!b.ordered, n: Number.isInteger(b.n) ? Math.min(b.n, 9999) : null, ai: !!b.ai };
  if (t === 'h') return { type: 'h', text: str(b.text, 500), level: b.level === 3 ? 3 : 2 };
  if (t === 'caption') return { type: 'caption', text: str(b.text, 2000) };
  if (t === 'table' && Array.isArray(b.rows)) return { type: 'table', header: b.header !== false, rows: b.rows.slice(0, LIMITS.rows).map(r => (Array.isArray(r) ? r : []).slice(0, LIMITS.cells).map(c => str(c, 2000))) };
  return null;
}
export function cleanDoc(body) {
  const sections = (Array.isArray(body?.sections) ? body.sections : []).slice(0, LIMITS.sections).map(s => ({ heading: str(s?.heading, 300), blocks: (Array.isArray(s?.blocks) ? s.blocks : []).slice(0, LIMITS.blocks).map(cleanBlock).filter(Boolean) }));
  return { title: str(body?.title, 500) || 'Dokument', subtitle: str(body?.subtitle, 500), authors: str(body?.authors, 1000), sections };
}

const FONT = 'Calibri';
const run = (r, extra = {}) => new TextRun({ text: r.text, bold: r.b, italics: r.i, underline: r.u ? {} : undefined, superScript: r.sup, subScript: r.sub, font: FONT, size: 22, ...extra });
const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFC5D2' };
function tableOf(b) {
  const width = Math.max(1, ...b.rows.map(r => r.length));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: b.rows.map((r, i) => new TableRow({
      tableHeader: b.header && i === 0,
      children: Array.from({ length: width }, (_, j) => new TableCell({
        margins: { top: 40, bottom: 40, left: 80, right: 80 },
        shading: b.header && i === 0 ? { fill: 'EEF2FA' } : undefined,
        children: [new Paragraph({ alignment: j > 0 ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: r[j] ?? '', bold: b.header && i === 0, font: FONT, size: 19 })] })],
      })),
    })),
  });
}
function blockOf(b) {
  if (b.type === 'h') return [new Paragraph({ heading: b.level === 3 ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_2, children: [new TextRun({ text: b.text, font: FONT })] })];
  if (b.type === 'caption') return [new Paragraph({ spacing: { before: 120, after: 120 }, children: [new TextRun({ text: b.text, italics: true, font: FONT, size: 20, color: '555555' })] })];
  if (b.type === 'table') return [tableOf(b), new Paragraph({ children: [] })];
  const extra = b.ai ? { highlight: 'yellow' } : {};
  const children = b.runs.map(r => run(r, extra));
  if (b.type === 'li') {
    if (b.ordered) return [new Paragraph({ indent: { left: 540, hanging: 300 }, spacing: { after: 60 }, children: [new TextRun({ text: `${b.n ?? 1}.\t`, font: FONT, size: 22 }), ...children] })];
    return [new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children })];
  }
  return [new Paragraph({ spacing: { after: 140, line: 300 }, children })];
}

export async function buildDocx(body) {
  const d = cleanDoc(body);
  const hasAI = d.sections.some(s => s.blocks.some(b => b.ai));
  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: d.title, font: FONT })] }),
    ...(d.subtitle ? [new Paragraph({ children: [new TextRun({ text: d.subtitle, font: FONT, color: '555555', size: 22 })] })] : []),
    ...(d.authors ? [new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: d.authors, font: FONT, italics: true, size: 22 })] })] : []),
    ...(hasAI ? [new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: 'Fragmenty zaznaczone na żółto przygotował asystent AI – sprawdź je i przeredaguj przed oddaniem dokumentu.', font: FONT, size: 18, color: '8A5A00' })] })] : []),
  ];
  d.sections.forEach(s => {
    if (!s.blocks.length) return;
    if (s.heading) children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 280 }, children: [new TextRun({ text: s.heading, font: FONT })] }));
    s.blocks.forEach(b => children.push(...blockOf(b)));
  });
  const doc = new Document({
    creator: 'Publication Workspace', title: d.title,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{
      properties: { page: { margin: { top: 1417, bottom: 1417, left: 1417, right: 1417 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })] })] }) },
      children,
    }],
  });
  return Packer.toBuffer(doc);
}
