import { supabase } from '@/integrations/supabase/client';
import { sharedRequest } from '@/lib/sharedRequest';

/**
 * The conversation list with unread counts. The menu badge, the home cards and the chat
 * screen all ask for it as a page opens, so callers that ask at the same moment share one read.
 */
export function loadConversations(userId: string): Promise<{ data: any; error: any }> {
  return sharedRequest(`conversations:${userId}`, async () => await (supabase as any).rpc('get_conversations'));
}
