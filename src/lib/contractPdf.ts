import { jsPDF } from 'jspdf';

export interface SignedContractPdfInput {
  title: string;
  version: string;
  bodyMd: string;
  signerName: string;
  signerEmail?: string | null;
  signedAtIso: string;
  /** PNG data URL of the drawn signature; null for older typed-only acceptances. */
  signatureDataUrl?: string | null;
  userAgent?: string | null;
}

type Block = { kind: 'h1' | 'h2' | 'h3' | 'p' | 'li'; text: string };

/** The built-in PDF fonts only cover Latin-1, so typographic characters become plain ones. */
function plain(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u25E6]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x20-\x7E\u00A1-\u00FF]/g, '');
}

function stripInline(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Markdown to plain headings, paragraphs and list items. */
export function markdownToBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length === 0) return;
    const text = stripInline(paragraph.join(' '));
    if (text) blocks.push({ kind: 'p', text });
    paragraph = [];
  };
  for (const raw of source.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^(```|---+$|\*\*\*+$|___+$)/.test(line)) { flush(); continue; }
    if (/^\|?[\s:|-]+\|?$/.test(line) && line.includes('-') && line.includes('|')) continue;
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const level = heading[1].length;
      blocks.push({ kind: level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3', text: stripInline(heading[2]) });
      continue;
    }
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const numbered = /^(\d+[.)])/.exec(line);
      blocks.push({ kind: 'li', text: `${numbered ? numbered[1] : '-'} ${stripInline(item[1])}` });
      continue;
    }
    if (line.startsWith('|')) {
      flush();
      const cells = line.replace(/^\||\|$/g, '').split('|').map((cell) => stripInline(cell)).filter(Boolean);
      if (cells.length) blocks.push({ kind: 'p', text: cells.join('   ') });
      continue;
    }
    paragraph.push(line.replace(/^>\s?/, ''));
  }
  flush();
  return blocks;
}

function arizonaTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toLocaleString('en-US', {
    timeZone: 'America/Phoenix', year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit',
  })} (Arizona)`;
}

/** Builds the signed paperwork as a PDF: the full text, then the signature block. */
export function generateSignedContractPdf(input: SignedContractPdfInput): { base64: string; blob: Blob; filename: string } {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 54;
  const width = pageWidth - margin * 2;
  const bottom = pageHeight - 60;
  let y = margin;

  const room = (needed: number) => {
    if (y + needed > bottom) { doc.addPage(); y = margin; }
  };
  const write = (text: string, size: number, style: 'normal' | 'bold', gapAfter: number, indent = 0, color = 20) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lineHeight = size * 1.38;
    for (const line of doc.splitTextToSize(plain(text), width - indent) as string[]) {
      room(lineHeight);
      doc.text(line, margin + indent, y + size);
      y += lineHeight;
    }
    y += gapAfter;
  };

  write('SUMMIT TRINITY', 10, 'bold', 6, 0, 110);
  write(input.title, 18, 'bold', 2);
  write(`Version ${input.version.replace(/^v(?=\d)/i, '')}`, 10, 'normal', 8, 0, 110);
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  const titleKey = plain(input.title).trim().toLowerCase();
  markdownToBlocks(input.bodyMd).forEach((block, index) => {
    // The title is already printed above.
    if (index === 0 && block.kind === 'h1' && plain(block.text).trim().toLowerCase() === titleKey) return;
    if (block.kind === 'h1') { y += 6; write(block.text, 14, 'bold', 6); }
    else if (block.kind === 'h2') { y += 4; write(block.text, 12, 'bold', 5); }
    else if (block.kind === 'h3') { y += 2; write(block.text, 11, 'bold', 4); }
    else if (block.kind === 'li') write(block.text, 10.5, 'normal', 3, 14);
    else write(block.text, 10.5, 'normal', 7);
  });

  // Signature block, kept together on one page.
  const agent = plain(input.userAgent || 'Not recorded');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const agentLines = (doc.splitTextToSize(`Device / browser: ${agent}`, width) as string[]).length;
  room(250 + agentLines * 12);
  y += 14;
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  write('SIGNATURE', 12, 'bold', 8);

  if (input.signatureDataUrl) {
    let drawn = false;
    try {
      const props = doc.getImageProperties(input.signatureDataUrl);
      const maxW = 260;
      const maxH = 90;
      const scale = Math.min(maxW / props.width, maxH / props.height);
      const w = props.width * scale;
      const h = props.height * scale;
      doc.addImage(input.signatureDataUrl, 'PNG', margin, y + (maxH - h), w, h, undefined, 'FAST');
      y += maxH + 2;
      drawn = true;
    } catch {
      drawn = false;
    }
    if (!drawn) write('The drawn signature could not be placed on this copy.', 10, 'normal', 4, 0, 110);
    doc.setDrawColor(60);
    doc.line(margin, y, margin + 280, y);
    y += 6;
    write('Signature (drawn electronically)', 8.5, 'normal', 10, 0, 110);
  } else {
    write('Electronic typed acceptance. This person accepted by typing their full name; no drawn signature was collected.', 10, 'normal', 10, 0, 90);
  }

  const date = new Date(input.signedAtIso);
  const utc = Number.isNaN(date.getTime()) ? input.signedAtIso : date.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
  write(`Full name: ${input.signerName}`, 10.5, 'bold', 2);
  write(`Email: ${input.signerEmail || 'Not recorded'}`, 10.5, 'normal', 2);
  write(`Signed: ${arizonaTime(input.signedAtIso)}`, 10.5, 'normal', 2);
  write(`Signed (UTC): ${utc}`, 10.5, 'normal', 6);
  write(`Device / browser: ${agent}`, 9, 'normal', 0, 0, 110);

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(140);
    doc.text(plain(`${input.title} - ${input.signerName}`).slice(0, 90), margin, pageHeight - 30);
    doc.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - 30, { align: 'right' });
  }

  const blob = doc.output('blob') as Blob;
  const base64 = (doc.output('datauristring') as string).split(',').pop() ?? '';
  const safeName = input.signerName.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Signer';
  return { base64, blob, filename: `Trinity-Agreement-${safeName}.pdf` };
}
