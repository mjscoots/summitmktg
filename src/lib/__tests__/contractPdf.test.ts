import { describe, expect, it } from 'bun:test';
import { generateSignedContractPdf, markdownToBlocks } from '@/lib/contractPdf';

// 1x1 PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const base = {
  title: 'Independent Sales Representative Agreement',
  version: '2027.1',
  bodyMd: '# Independent Sales Representative Agreement\n\n## 1. Term\n\nThis runs for the **summer** season.\n\n- First item\n- Second item',
  signerName: 'Sam O\'Rivera Jr.',
  signerEmail: 'sam@example.com',
  signedAtIso: '2026-12-28T22:52:00.000Z',
  userAgent: 'TestBrowser/1.0',
};

describe('signed paperwork PDF', () => {
  it('turns markdown into plain headings, paragraphs and list items', () => {
    expect(markdownToBlocks(base.bodyMd)).toEqual([
      { kind: 'h1', text: 'Independent Sales Representative Agreement' },
      { kind: 'h2', text: '1. Term' },
      { kind: 'p', text: 'This runs for the summer season.' },
      { kind: 'li', text: '- First item' },
      { kind: 'li', text: '- Second item' },
    ]);
  });

  it('returns a real PDF with a safe file name', () => {
    const pdf = generateSignedContractPdf({ ...base, signatureDataUrl: PNG });
    expect(pdf.base64.startsWith('JVBERi0')).toBe(true);
    expect(pdf.filename).toBe('Trinity-Agreement-Sam_O_Rivera_Jr.pdf');
    expect(pdf.blob.size).toBeGreaterThan(1000);
  });

  it('carries the signer, both times and the device in the signature block', () => {
    const text = atob(generateSignedContractPdf({ ...base, signatureDataUrl: PNG }).base64);
    expect(text).toContain('Full name: Sam O\'Rivera Jr.');
    expect(text).toContain('Email: sam@example.com');
    expect(text).toContain('Signed \\(UTC\\): 2026-12-28 22:52:00 UTC');
    expect(text).toContain('December 28, 2026');
    expect(text).toContain('\\(Arizona\\)');
    expect(text).toContain('TestBrowser/1.0');
    expect(text).toContain('Signature \\(drawn electronically\\)');
  });

  it('marks an older typed-only acceptance instead of showing a signature', () => {
    const text = atob(generateSignedContractPdf({ ...base, signatureDataUrl: null }).base64);
    expect(text).toContain('Electronic typed acceptance');
    expect(text).not.toContain('Signature \\(drawn electronically\\)');
  });

  it('runs onto more pages for long paperwork', () => {
    const long = Array.from({ length: 120 }, (_, i) => `Clause ${i + 1}. The representative agrees to the terms set out in this clause and the ones before it.`).join('\n\n');
    const text = atob(generateSignedContractPdf({ ...base, bodyMd: long, signatureDataUrl: PNG }).base64);
    expect(text).toContain('Page 1 of ');
    expect(text).not.toContain('Page 1 of 1');
  });
});
