import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase, uniqueChannel } from '@/lib/supabase';
import type { Order, OrderStatus, PaymentMethod } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

const ORDER_SELECT =
  '*, listing:listings(id, title, price, status, listing_images(storage_path, position)), buyer:profiles!buyer_id(id, full_name), seller:profiles!seller_id(id, full_name)';

function sortImages(order: Order): Order {
  if (!order.listing) return order;
  return {
    ...order,
    listing: {
      ...order.listing,
      listing_images: [...(order.listing.listing_images ?? [])].sort(
        (a, b) => a.position - b.position,
      ),
    },
  };
}

/** Everything I am buying or selling, newest first. */
export function useOrders() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['orders', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as Order[]).map(sortImages);
    },
  });
}

/** One order, refreshed live when the other person acts on it. */
export function useOrder(id: string) {
  const qc = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel(uniqueChannel(`order:${id}`))
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` },
        () => {
          qc.invalidateQueries({ queryKey: ['order', id] });
          qc.invalidateQueries({ queryKey: ['orders'] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, qc]);

  return useQuery({
    queryKey: ['order', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(ORDER_SELECT)
        .eq('id', id)
        .single();
      if (error) throw error;
      return sortImages(data as unknown as Order);
    },
  });
}

/** My pending or accepted order for a listing, if I have one. */
export function useOpenOrderForListing(listingId: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['open-order', listingId, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select('id, status')
        .eq('listing_id', listingId)
        .eq('buyer_id', userId!)
        .in('status', ['pending', 'accepted'])
        .maybeSingle();
      if (error) throw error;
      return data as { id: string; status: OrderStatus } | null;
    },
  });
}

/** The latest offer the seller accepted from me for this listing, or null. */
export function useAgreedPrice(listingId: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['agreed-price', listingId, userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: conversation, error: convError } = await supabase
        .from('conversations')
        .select('id')
        .eq('listing_id', listingId)
        .eq('buyer_id', userId!)
        .maybeSingle();
      if (convError) throw convError;
      if (!conversation) return null;

      const { data, error } = await supabase
        .from('messages')
        .select('offer_amount')
        .eq('conversation_id', conversation.id)
        .eq('kind', 'offer')
        .eq('offer_status', 'accepted')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? Number(data.offer_amount) : null;
    },
  });
}

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { listingId: string; method: PaymentMethod; note: string }) => {
      // The database sets the price itself, so the app cannot send a wrong amount.
      const { data, error } = await supabase.rpc('create_order', {
        p_listing: input.listingId,
        p_method: input.method,
        p_note: input.note.trim(),
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['open-order'] });
    },
  });
}

export function useUpdateOrderStatus(orderId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: OrderStatus) => {
      const { error } = await supabase.rpc('update_order_status', {
        p_order: orderId,
        p_status: status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['order', orderId] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['open-order'] });
      qc.invalidateQueries({ queryKey: ['listings'] });
      qc.invalidateQueries({ queryKey: ['listing'] });
      qc.invalidateQueries({ queryKey: ['my-listings'] });
    },
  });
}
