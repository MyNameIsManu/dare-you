-- Profile pictures
--
-- Files live in the public 'avatars' bucket at  <user id>/<timestamp>.jpg
-- and profiles.avatar_url holds the file's public URL.
-- Public, because avatars show up everywhere (friend lists, search, profiles)
-- and signed URLs would expire. Profiles are visible to all signed-in users
-- anyway, so a public avatar reveals nothing new.
--
-- Every upload gets a new file name, so browsers and expo-image never show a
-- cached old picture. The app deletes the previous files after an upload.

------------------------------------------------------------
-- 1. Public bucket: small images only (the app resizes to 512 × 512)
------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2 * 1024 * 1024,                         -- 2 MB per picture
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

------------------------------------------------------------
-- 2. Everyone manages only their own folder (<user id>/...)
------------------------------------------------------------
create policy "Users upload their own avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Needed to list the own folder (to clean up old pictures)
create policy "Users see their own avatar files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users delete their own avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
