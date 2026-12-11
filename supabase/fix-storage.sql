-- Run this once in the Supabase SQL Editor (New query > paste > Run).
-- It lets signed-in users read photo records and replace their own photos,
-- which the photo upload needs in order to succeed.

create policy "Signed-in users can view listing photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'listing-images');

create policy "Users update photos in their own folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
