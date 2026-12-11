import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { IMAGE_BUCKET, PAGE_SIZE } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import type { Listing, ListingStatus } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

const LISTING_SELECT =
  '*, listing_images(storage_path, position), seller:profiles!seller_id(id, full_name, campus)';

function sortImages(listing: Listing): Listing {
  return {
    ...listing,
    listing_images: [...(listing.listing_images ?? [])].sort((a, b) => a.position - b.position),
  };
}

export type ListingFilters = { search: string; category: string | null };

/** The home feed: active listings, newest first, loaded page by page. */
export function useListings({ search, category }: ListingFilters) {
  return useInfiniteQuery({
    queryKey: ['listings', { search, category }],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .from('listings')
        .select(LISTING_SELECT)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .range(pageParam * PAGE_SIZE, pageParam * PAGE_SIZE + PAGE_SIZE - 1);

      if (category) query = query.eq('category', category);
      // Strip characters that have a special meaning in a search pattern.
      const term = search.trim().replace(/[%_,()]/g, ' ');
      if (term) query = query.ilike('title', `%${term}%`);

      const { data, error } = await query;
      if (error) throw error;
      return (data as unknown as Listing[]).map(sortImages);
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length : undefined,
  });
}

export function useListing(id: string) {
  return useQuery({
    queryKey: ['listing', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('listings')
        .select(LISTING_SELECT)
        .eq('id', id)
        .single();
      if (error) throw error;
      return sortImages(data as unknown as Listing);
    },
  });
}

export function useMyListings() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-listings', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('listings')
        .select(LISTING_SELECT)
        .eq('seller_id', userId!)
        .neq('status', 'removed')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as Listing[]).map(sortImages);
    },
  });
}

export type NewListing = {
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  imageUris: string[];
};

/** Creates the listing, uploads its photos, then links the photos to it. */
export function useCreateListing() {
  const { userId } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: NewListing) => {
      if (!userId) throw new Error('You must be signed in.');

      const { data: listing, error } = await supabase
        .from('listings')
        .insert({
          title: input.title.trim(),
          description: input.description.trim(),
          price: input.price,
          category: input.category,
          condition: input.condition,
        })
        .select('id')
        .single();
      if (error) throw error;

      try {
        const rows: { listing_id: string; storage_path: string; position: number }[] = [];
        for (let i = 0; i < input.imageUris.length; i++) {
          const path = `${userId}/${listing.id}/${i}.jpg`;
          const file = await fetch(input.imageUris[i]).then((r) => r.arrayBuffer());
          const { error: uploadError } = await supabase.storage
            .from(IMAGE_BUCKET)
            .upload(path, file, { contentType: 'image/jpeg' });
          if (uploadError) throw uploadError;
          rows.push({ listing_id: listing.id, storage_path: path, position: i });
        }
        if (rows.length > 0) {
          const { error: imgError } = await supabase.from('listing_images').insert(rows);
          if (imgError) throw imgError;
        }
      } catch (e) {
        // Do not leave a listing without its photos behind.
        await supabase.from('listings').delete().eq('id', listing.id);
        throw e;
      }

      return listing.id as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['listings'] });
      qc.invalidateQueries({ queryKey: ['my-listings'] });
    },
  });
}

export function useSetListingStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ListingStatus }) => {
      const { error } = await supabase.from('listings').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['listing', id] });
      qc.invalidateQueries({ queryKey: ['listings'] });
      qc.invalidateQueries({ queryKey: ['my-listings'] });
    },
  });
}

/** A seller's active listings, for their public profile. */
export function useSellerListings(sellerId: string | undefined) {
  return useQuery({
    queryKey: ['seller-listings', sellerId],
    enabled: !!sellerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('listings')
        .select(LISTING_SELECT)
        .eq('seller_id', sellerId!)
        .eq('status', 'active')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as Listing[]).map(sortImages);
    },
  });
}

export type ListingChanges = {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  /** storage paths of photos the seller removed */
  removedPaths: string[];
  /** local files the seller added */
  newImageUris: string[];
  /** position to give the first new photo */
  nextPosition: number;
};

/** Saves edits to a listing: its details, removed photos and added photos. */
export function useUpdateListing() {
  const { userId } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: ListingChanges) => {
      if (!userId) throw new Error('You must be signed in.');

      const { error } = await supabase
        .from('listings')
        .update({
          title: input.title.trim(),
          description: input.description.trim(),
          price: input.price,
          category: input.category,
          condition: input.condition,
        })
        .eq('id', input.id);
      if (error) throw error;

      if (input.removedPaths.length > 0) {
        const { error: rowError } = await supabase
          .from('listing_images')
          .delete()
          .eq('listing_id', input.id)
          .in('storage_path', input.removedPaths);
        if (rowError) throw rowError;
        // Best effort: a leftover file wastes a little space but breaks nothing.
        await supabase.storage.from(IMAGE_BUCKET).remove(input.removedPaths);
      }

      const stamp = Date.now();
      const rows: { listing_id: string; storage_path: string; position: number }[] = [];
      for (let i = 0; i < input.newImageUris.length; i++) {
        const path = `${userId}/${input.id}/${stamp}-${i}.jpg`;
        const file = await fetch(input.newImageUris[i]).then((r) => r.arrayBuffer());
        const { error: uploadError } = await supabase.storage
          .from(IMAGE_BUCKET)
          .upload(path, file, { contentType: 'image/jpeg' });
        if (uploadError) throw uploadError;
        rows.push({ listing_id: input.id, storage_path: path, position: input.nextPosition + i });
      }
      if (rows.length > 0) {
        const { error: imgError } = await supabase.from('listing_images').insert(rows);
        if (imgError) throw imgError;
      }
    },
    onSuccess: (_data, input) => {
      qc.invalidateQueries({ queryKey: ['listing', input.id] });
      qc.invalidateQueries({ queryKey: ['listings'] });
      qc.invalidateQueries({ queryKey: ['my-listings'] });
      qc.invalidateQueries({ queryKey: ['seller-listings'] });
    },
  });
}

// --- Favorites -------------------------------------------------------------

export function useFavoriteIds() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['favorite-ids', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('favorites').select('listing_id');
      if (error) throw error;
      return data.map((f) => f.listing_id as string);
    },
  });
}

export function useFavoriteListings(enabled: boolean) {
  const { data: ids = [] } = useFavoriteIds();
  return useQuery({
    queryKey: ['favorite-listings', ids],
    enabled,
    queryFn: async () => {
      if (ids.length === 0) return [] as Listing[];
      const { data, error } = await supabase
        .from('listings')
        .select(LISTING_SELECT)
        .in('id', ids)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as unknown as Listing[]).map(sortImages);
    },
  });
}

export function useToggleFavorite() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const key = ['favorite-ids', userId];

  return useMutation({
    mutationFn: async ({ listingId, isFavorite }: { listingId: string; isFavorite: boolean }) => {
      if (isFavorite) {
        const { error } = await supabase.from('favorites').delete().eq('listing_id', listingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('favorites').insert({ listing_id: listingId });
        if (error) throw error;
      }
    },
    // Update the heart immediately, and roll back if the request fails.
    onMutate: async ({ listingId, isFavorite }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData<string[]>(
        key,
        isFavorite ? previous.filter((id) => id !== listingId) : [...previous, listingId],
      );
      return { previous };
    },
    onError: (_e, _vars, context) => {
      if (context) qc.setQueryData(key, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useReportListing() {
  return useMutation({
    mutationFn: async ({ listingId, reason }: { listingId: string; reason: string }) => {
      const { error } = await supabase
        .from('reports')
        .insert({ listing_id: listingId, reason });
      if (error) throw error;
    },
  });
}
