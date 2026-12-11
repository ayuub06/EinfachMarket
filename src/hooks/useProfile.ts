import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';

/** The signed-in user's own profile. */
export function useProfile() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId!)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });
}

export function useUpdateProfile() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { full_name: string; campus: string }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: input.full_name.trim(), campus: input.campus.trim() })
        .eq('id', userId!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile', userId] }),
  });
}

/** Anyone's public profile (name and campus), for seller pages. */
export function usePublicProfile(id: string | undefined) {
  return useQuery({
    queryKey: ['public-profile', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, campus, created_at')
        .eq('id', id!)
        .single();
      if (error) throw error;
      return data as Pick<Profile, 'id' | 'full_name' | 'campus' | 'created_at'>;
    },
  });
}

/** Permanently deletes the signed-in user's account and everything they posted. */
export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
}
