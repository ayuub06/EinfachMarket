import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { formatPrice } from '@/lib/config';
import { supabase, uniqueChannel } from '@/lib/supabase';
import type { Conversation, Listing, Message } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

const CONVERSATION_SELECT =
  '*, listing:listings(id, title, price, status), buyer:profiles!buyer_id(id, full_name), seller:profiles!seller_id(id, full_name)';

/** All of my conversations, most recent first. Refreshes when any message arrives. */
export function useConversations() {
  const { userId } = useAuth();
  const qc = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    // Row Level Security means we only ever receive messages from our own chats.
    const channel = supabase
      .channel(uniqueChannel('inbox'))
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => qc.invalidateQueries({ queryKey: ['conversations'] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);

  return useQuery({
    queryKey: ['conversations', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select(CONVERSATION_SELECT)
        .order('last_message_at', { ascending: false });
      if (error) throw error;
      return data as unknown as Conversation[];
    },
  });
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: ['conversation', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversations')
        .select(CONVERSATION_SELECT)
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as Conversation;
    },
  });
}

/** Adds a new message, or replaces it if it is already in the list (e.g. an answered offer). */
function upsertMessage(list: Message[] | undefined, message: Message) {
  const current = list ?? [];
  return current.some((m) => m.id === message.id)
    ? current.map((m) => (m.id === message.id ? message : m))
    : [...current, message];
}

/** Messages of one conversation (oldest first), kept live with Supabase Realtime. */
export function useMessages(conversationId: string) {
  const qc = useQueryClient();
  const key = ['messages', conversationId];

  useEffect(() => {
    const channel = supabase
      .channel(uniqueChannel(`messages:${conversationId}`))
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') return;
          qc.setQueryData<Message[]>(['messages', conversationId], (old) =>
            upsertMessage(old, payload.new as Message),
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, qc]);

  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as Message[];
    },
  });
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await supabase
        .from('messages')
        .insert({ conversation_id: conversationId, body: body.trim() })
        .select('*')
        .single();
      if (error) throw error;
      return data as Message;
    },
    onSuccess: (message) => {
      qc.setQueryData<Message[]>(['messages', conversationId], (old) => upsertMessage(old, message));
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

/** The buyer proposes a different price. */
export function useSendOffer(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (amount: number) => {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          body: `Offer: ${formatPrice(amount)}`,
          kind: 'offer',
          offer_amount: amount,
        })
        .select('*')
        .single();
      if (error) throw error;
      return data as Message;
    },
    onSuccess: (message) => {
      qc.setQueryData<Message[]>(['messages', conversationId], (old) => upsertMessage(old, message));
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

/** The seller accepts or declines an offer. */
export function useRespondOffer(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, accept }: { messageId: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_offer', {
        p_message: messageId,
        p_accept: accept,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', conversationId] });
      qc.invalidateQueries({ queryKey: ['agreed-price'] });
    },
  });
}

export async function markConversationRead(conversationId: string) {
  await supabase.rpc('mark_conversation_read', { p_conversation: conversationId });
}

/** Opens the existing chat about a listing, or creates it. Returns the conversation id. */
export async function getOrCreateConversation(
  listing: Pick<Listing, 'id' | 'seller_id'>,
  buyerId: string,
) {
  const { data: existing, error: findError } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', listing.id)
    .eq('buyer_id', buyerId)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) return existing.id as string;

  const { data: created, error } = await supabase
    .from('conversations')
    .insert({ listing_id: listing.id, seller_id: listing.seller_id })
    .select('id')
    .single();
  if (error) throw error;
  return created.id as string;
}

/**
 * Opens the chat between an order's buyer and seller.
 * Only the buyer can start a new chat; the seller can open one that already exists.
 */
export async function openOrderConversation(
  order: { listing_id: string; buyer_id: string; seller_id: string },
  userId: string,
) {
  if (userId === order.buyer_id) {
    return getOrCreateConversation({ id: order.listing_id, seller_id: order.seller_id }, userId);
  }
  const { data, error } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', order.listing_id)
    .eq('buyer_id', order.buyer_id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The buyer has not started a chat yet.');
  return data.id as string;
}
