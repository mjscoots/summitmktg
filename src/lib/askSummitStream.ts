import { supabase } from '@/integrations/supabase/client';

export interface AskSummitMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AskSummitRequest {
  messages: AskSummitMessage[];
  mode: 'ask' | 'practice';
  finish?: boolean;
  voice?: boolean;
  thread_id?: string | null;
  active_vertical?: string | null;
}

interface StreamOptions {
  signal?: AbortSignal;
  onDelta?: (answerSoFar: string) => void;
  onThread?: (threadId: string) => void;
}

/** Calls the existing Ask Trinity backend and returns the full reply once the stream ends. */
export async function streamAskSummit(request: AskSummitRequest, options: StreamOptions = {}): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('You need to sign in again.');

  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ask-summit`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: options.signal,
  });

  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'The assistant is unavailable right now.');
  }

  const thread = res.headers.get('X-Thread-Id');
  if (thread) options.onThread?.(thread);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (payload === '[DONE]') continue;
      try {
        const delta = JSON.parse(payload).choices?.[0]?.delta?.content;
        if (delta) {
          answer += delta;
          options.onDelta?.(answer);
        }
      } catch {
        // partial chunk
      }
    }
  }
  return answer;
}
