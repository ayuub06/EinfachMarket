import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import type { Review } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

/** All reviews a seller has received, newest first. */
export function useSellerReviews(sellerId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', sellerId],
    enabled: !!sellerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*, reviewer:profiles!reviewer_id(id, full_name)')
        .eq('seller_id', sellerId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as Review[];
    },
  });
}

export function ratingSummary(reviews: Review[] | undefined) {
  const list = reviews ?? [];
  if (list.length === 0) return { average: 0, count: 0 };
  const total = list.reduce((sum, r) => sum + r.rating, 0);
  return { average: total / list.length, count: list.length };
}

/** Whether I already reviewed this purchase. */
export function useMyReview(listingId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-review', listingId, userId],
    enabled: !!userId && !!listingId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, rating, comment')
        .eq('listing_id', listingId!)
        .eq('reviewer_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return data as { id: string; rating: number; comment: string } | null;
    },
  });
}

export function useCreateReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      sellerId: string;
      listingId: string;
      rating: number;
      comment: string;
    }) => {
      const { error } = await supabase.from('reviews').insert({
        seller_id: input.sellerId,
        listing_id: input.listingId,
        rating: input.rating,
        comment: input.comment.trim(),
      });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      qc.invalidateQueries({ queryKey: ['reviews', input.sellerId] });
      qc.invalidateQueries({ queryKey: ['my-review', input.listingId] });
    },
  });
}
