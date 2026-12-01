import { Fragment, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldHint, FieldLabel, QuestionCard, inputClass, textareaClass } from './InterviewFormComponents';

type Field = { id: string; label: string; suffix: string; number: boolean };
type Line = {
  id: string;
  text: string;
  kind: 'title' | 'heading' | 'divider' | 'question' | 'hint' | 'subtitle' | 'text' | 'notes' | 'fields' | 'checkbox' | 'choice';
  context: string;
  fields: Field[];
  options: string[];
  label: string;
  nested: boolean;
};

const displayText = (text: string) => text.replace(/ — /g, ': ').replace(/[—–]/g, '-').replace(/ · /g, ' | ');
const plainText = (text: string) => displayText(text).replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)').replace(/\*\*/g, '').replace(/\*/g, '');

function inline(text: string): ReactNode[] {
  const pieces = displayText(text).split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return pieces.map((piece, index) => {
    const link = piece.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, url] = link;
      // Only the supplied HTTPS destinations can become active links.
      if (!url.startsWith('https://')) return <Fragment key={index}>{label}</Fragment>;
      return <a key={index} href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4 break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{label}</a>;
    }
    if (piece.startsWith('**') && piece.endsWith('**')) return <strong key={index}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith('*') && piece.endsWith('*')) return <em key={index}>{piece.slice(1, -1)}</em>;
    return <Fragment key={index}>{piece}</Fragment>;
  });
}

function parse(source: string): Line[] {
  let context = '';
  let question = '';
  return source.split(/\r?\n/).flatMap((raw, index) => {
    const text = raw.trim();
    if (!text) return [];
    const id = `line-${index}`;
    const line: Line = { id, text, context, kind: 'text', fields: [], options: [], label: '', nested: /^\s{2,}-/.test(raw) };
    if (text.startsWith('# ')) line.kind = 'title';
    else if (text.startsWith('## ')) { line.kind = 'heading'; context = text.slice(3); question = ''; }
    else if (text === '---') line.kind = 'divider';
    else if (/^\*\*\d+\. .+\*\*$/.test(text)) { line.kind = 'question'; context = text.slice(2, -2); question = context; }
    else if (/^_{3,}$/.test(text)) { line.kind = 'notes'; line.label = `Notes ${question || context}`; }
    else if (/^- \[ \]/.test(text)) { line.kind = 'checkbox'; line.label = text.replace(/^- \[ \]\s*/, ''); }
    else {
      const content = text.replace(/^- /, '');
      const choices = [...content.matchAll(/\[ \]\s*(Yes|No|N\/A)/g)];
      if (choices.length) {
        line.kind = 'choice';
        line.label = content.slice(0, choices[0].index).trim();
        line.options = choices.map(match => match[1]);
      } else if (/^Overall:\s+1\s+2\s+3\s+4\s+5$/.test(content)) {
        line.kind = 'choice'; line.label = 'Overall:'; line.options = ['1', '2', '3', '4', '5'];
      }
      const runs = [...content.matchAll(/_{3,}/g)];
      if (runs.length) {
        if (line.kind !== 'choice') line.kind = 'fields';
        let start = line.kind === 'choice' ? content.indexOf('Notes:') : 0;
        line.fields = runs.map((run, fieldIndex) => {
          const offset = run.index ?? 0;
          const label = content.slice(Math.max(0, start), offset).trim();
          const suffix = content.slice(offset + run[0].length).match(/^\s*(\/\s*(?:5|10))\b/)?.[1] ?? '';
          start = offset + run[0].length + (suffix ? content.slice(offset + run[0].length).indexOf(suffix) + suffix.length : 0);
          return { id: `${id}-${fieldIndex}`, label, suffix, number: Boolean(suffix) };
        });
      }
      if (line.kind === 'text') {
        if (text.startsWith('*') && !text.startsWith('**')) line.kind = 'hint';
        else if (text.includes(' · ')) line.kind = 'subtitle';
      }
      if (line.kind === 'text' && text.endsWith(':')) context = text;
    }
    line.context = context;
    return [line];
  });
}

export function InterviewChecklist({ source }: { source: string }) {
  const { profile } = useAuth();
  const prefix = useId();
  const lines = useMemo(() => parse(source), [source]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const value = (id: string, label = '') => answers[id] ?? (/^Interviewer:\s*$/i.test(label) ? profile?.full_name ?? '' : '');
  const change = (id: string, answer: string) => {
    setAnswers(previous => ({ ...previous, [id]: answer }));
    setCopied(false);
  };
  const copy = async () => {
    const result = lines.map(line => {
      if (line.kind === 'notes') return `${plainText(line.label)}: ${value(line.id)}`;
      if (line.kind === 'checkbox') return `${value(line.id) ? '[x]' : '[ ]'} ${plainText(line.label)}`;
      if (line.kind === 'fields' || line.kind === 'choice') {
        const selection = line.kind === 'choice' ? `${plainText(line.label)} ${value(line.id)}` : '';
        return [selection, ...line.fields.map(field => `${plainText(field.label)} ${value(field.id, field.label)}${field.suffix ? ` ${field.suffix}` : ''}`)].filter(Boolean).join('  ');
      }
      return plainText(line.text.replace(/^#{1,2} /, '').replace(/^- /, ''));
    }).join('\n\n');
    try {
      await navigator.clipboard.writeText(result);
      setCopyFailed(false);
      setCopied(true);
    } catch { setCopyFailed(true); }
  };
  const renderFields = (line: Line) => <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
    {line.fields.map(field => <div key={field.id} className="min-w-0">
      <label htmlFor={`${prefix}-${field.id}`} className="block text-sm font-medium text-foreground mb-1.5">{inline(field.label)}</label>
      <div className="flex min-w-0 items-center gap-2">
        <input id={`${prefix}-${field.id}`} aria-label={plainText(`${line.context} ${field.label}`)} type={field.number ? 'number' : 'text'} value={value(field.id, field.label)} onChange={event => change(field.id, event.target.value)} className={`${inputClass} min-h-11 min-w-0 print:hidden`} />
        <span className="hidden print:block min-h-11 flex-1 whitespace-pre-wrap break-words border-b border-border">{value(field.id, field.label)}</span>
        {field.suffix && <span className="shrink-0 text-sm">{field.suffix}</span>}
      </div>
    </div>)}
  </div>;

  return <article data-interview-checklist className="min-w-0 space-y-5 text-foreground break-words print:space-y-3 print:text-sm">
    {/* Scoped to these forms, including chrome outside AppLayout. No global stylesheet changes. */}
    <style>{`@media print {
      body:has([data-interview-checklist]) {
        --foreground: 0 0% 0%; --muted-foreground: 0 0% 25%; --border: 0 0% 65%;
        --primary: 0 0% 0%; background: transparent !important;
      }
      body:has([data-interview-checklist]) *:not(:has([data-interview-checklist])):not([data-interview-checklist]):not([data-interview-checklist] *) { display: none !important; }
      body:has([data-interview-checklist]) *:has([data-interview-checklist]) {
        display: block !important; position: static !important; padding: 0 !important;
        margin: 0 !important; min-height: 0 !important; height: auto !important;
        max-width: none !important; overflow: visible !important; transform: none !important;
        animation: none !important; background: transparent !important;
        --foreground: 0 0% 0%; --muted-foreground: 0 0% 25%; --border: 0 0% 65%; --primary: 0 0% 0%;
      }
    }`}</style>
    <div className="rounded-lg border border-border/30 bg-muted/30 p-4 text-sm text-muted-foreground print:hidden">Read-along and printable form. Nothing you type here is saved or sent. Use Copy answers or Print before you leave this page.</div>
    {lines.map((line, index) => {
      let content: ReactNode;
      switch (line.kind) {
        case 'title': content = <h1 className="text-xl font-bold text-foreground">{inline(line.text.slice(2))}</h1>; break;
        case 'heading': content = <h2 className="text-base font-semibold text-foreground pt-4 print:break-after-avoid">{inline(line.text.slice(3))}</h2>; break;
        case 'divider': content = <hr className="border-border/40" />; break;
        case 'subtitle': content = <p className="text-xs text-muted-foreground">{inline(line.text)}</p>; break;
        case 'question': content = <QuestionCard className="pt-3 print:break-after-avoid"><FieldLabel required={false}>{inline(line.text)}</FieldLabel></QuestionCard>; break;
        case 'hint': content = <FieldHint>{inline(line.text)}</FieldHint>; break;
        case 'notes': content = <div>
          <textarea aria-label={plainText(line.label)} rows={2} value={value(line.id)} onChange={event => change(line.id, event.target.value)} className={`${textareaClass} min-h-11 print:hidden`} />
          <div className="hidden print:block min-h-11 whitespace-pre-wrap break-words border-b border-border">{value(line.id)}</div>
        </div>; break;
        case 'fields': content = renderFields(line); break;
        case 'checkbox': content = <label htmlFor={`${prefix}-${line.id}`} className="flex min-h-11 items-start gap-3 py-2 text-sm cursor-pointer print:break-inside-avoid">
          <Checkbox id={`${prefix}-${line.id}`} checked={Boolean(value(line.id))} onCheckedChange={checked => change(line.id, checked === true ? 'checked' : '')} className="mt-1 shrink-0 print:hidden" />
          <span className="hidden print:inline">{value(line.id) ? '[x]' : '[ ]'}</span>
          <span className="min-w-0">{inline(line.label)}</span>
        </label>; break;
        case 'choice': content = <QuestionCard className="print:break-inside-avoid">
          <div role="group" aria-label={plainText(`${line.context} ${line.label}`)}>
            <p className="text-sm font-medium mb-2">{inline(line.label)}</p>
            <div className="flex flex-wrap gap-2 print:hidden">{line.options.map(option => <Button key={option} type="button" variant={value(line.id) === option ? 'default' : 'outline'} aria-pressed={value(line.id) === option} className="min-h-11 min-w-11" onClick={() => change(line.id, value(line.id) === option ? '' : option)}>{option}</Button>)}</div>
            <p className="hidden print:block">{line.options.map(option => `${value(line.id) === option ? '[x]' : '[ ]'} ${option}`).join('   ')}</p>
          </div>
          {line.fields.length > 0 && renderFields(line)}
        </QuestionCard>; break;
        default: content = <p className="text-sm leading-relaxed">{inline(line.text.replace(/^- /, ''))}</p>;
      }
      const titleAreaEnd = line.kind === 'subtitle' || (line.kind === 'title' && lines[index + 1]?.kind !== 'subtitle');
      return <Fragment key={line.id}>
        <div className={line.nested ? 'pl-6 min-w-0' : 'min-w-0'}>{content}</div>
        {titleAreaEnd && <div className="flex flex-wrap gap-2 print:hidden">
          <Button type="button" variant="outline" className="min-h-11" onClick={copy}>{copied ? 'Copied' : 'Copy answers'}</Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => window.print()}>Print</Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { setAnswers({}); setCopied(false); setCopyFailed(false); }}>Clear form</Button>
          <span role="status" className="w-full text-xs text-muted-foreground">{copyFailed ? 'Copy unavailable. Please use Print.' : copied ? 'Copied' : ''}</span>
        </div>}
      </Fragment>;
    })}
  </article>;
}