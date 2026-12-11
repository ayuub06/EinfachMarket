// Supabase Edge Function: sends a push notification when a chat message is created.
// It is called by a Database Webhook on INSERT into public.messages (see README).

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

type MessageRecord = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
};

Deno.serve(async (req) => {
  // Only the database webhook knows this secret.
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('WEBHOOK_SECRET')) {
    return new Response('Unauthorized', { status: 401 });
  }

  const payload = await req.json();
  const message = payload.record as MessageRecord | undefined;
  if (!message) return new Response('No record', { status: 400 });

  const { data: conversation } = await supabase
    .from('conversations')
    .select('id, buyer_id, seller_id, listing:listings(title)')
    .eq('id', message.conversation_id)
    .single();
  if (!conversation) return new Response('Conversation not found', { status: 404 });

  const recipientId =
    conversation.buyer_id === message.sender_id ? conversation.seller_id : conversation.buyer_id;

  const [{ data: sender }, { data: tokens }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', message.sender_id).single(),
    supabase.from('push_tokens').select('token').eq('user_id', recipientId),
  ]);

  if (!tokens || tokens.length === 0) {
    return Response.json({ sent: 0 });
  }

  const notifications = tokens.map((t) => ({
    to: t.token,
    sound: 'default',
    title: sender?.full_name || 'New message',
    body: message.body.slice(0, 140),
    data: { conversationId: message.conversation_id },
  }));

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(notifications),
  });

  return Response.json({ sent: notifications.length, expoStatus: res.status });
});
