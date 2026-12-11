-- Admin badge on profile pages
--
-- Admins are recognised by their confirmed email (see daily_dare_limit.sql),
-- and those emails must stay private. This function only answers yes/no for
-- one profile, never the email. The app calls it on a profile page to show
-- the golden ring and the "Admin" label.

create function public.is_admin_account(target_profile_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.admin_emails a
      on a.email = regexp_replace(lower(u.email), '\+[^@]*@', '@')
    where u.id = target_profile_id
      and u.email_confirmed_at is not null
  );
$$;

revoke execute on function public.is_admin_account(uuid) from public, anon;
grant execute on function public.is_admin_account(uuid) to authenticated;
