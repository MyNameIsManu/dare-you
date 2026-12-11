-- Emoji reactions on comments and on a dare's (pinned) description
--
-- Rules:
--   - One reaction per person and target, like WhatsApp: picking another
--     emoji replaces it, picking the same one again removes it.
--   - A fixed set for the test phase: 👍 ❤️ 😂 😮 🔥 👏
--   - Same people as for writing comments may react (creator, recipient,
--     friends of the recipient, as long as they can see the dare).
--     Removing your own reaction is always possible.
--   - Everyone who can see the dare sees the reactions.
--   - Deleting a comment removes its reactions.
--
-- comment_id = null means the reaction is on the dare's description.

------------------------------------------------------------
-- 1. Table
------------------------------------------------------------
create table public.dare_reactions (
  id bigint generated always as identity primary key,
  dare_id bigint not null references public.dares (id) on delete cascade,
  -- null = on the description
  comment_id bigint,
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '🔥', '👏')),
  created_at timestamptz not null default now(),

  -- The comment must belong to the same dare
  foreign key (dare_id, comment_id)
    references public.dare_comments (dare_id, id) on delete cascade,
  -- One reaction per person and target (the description counts as one target)
  constraint dare_reactions_one_per_person
    unique nulls not distinct (dare_id, comment_id, user_id)
);

create index dare_reactions_comment_idx on public.dare_reactions (comment_id);

------------------------------------------------------------
-- 2. Row Level Security
------------------------------------------------------------
alter table public.dare_reactions enable row level security;

create policy "See reactions on visible dares"
  on public.dare_reactions for select to authenticated
  using (
    exists (select 1 from public.dares d where d.id = dare_id)
  );

create policy "React where you may comment"
  on public.dare_reactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_comment_on_dare(dare_id)
    and (
      -- On the description: only if there is one
      (comment_id is null and exists (
        select 1 from public.dares d
        where d.id = dare_id and d.description is not null
      ))
      -- On a comment: not on a deleted one
      or exists (
        select 1 from public.dare_comments c
        where c.id = comment_id and c.deleted_at is null
      )
    )
  );

create policy "Remove your own reaction"
  on public.dare_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.dare_reactions from anon, authenticated;
grant select, delete on public.dare_reactions to authenticated;
grant insert (dare_id, comment_id, emoji) on public.dare_reactions to authenticated;

------------------------------------------------------------
-- 3. Set, change or remove my reaction in one step
--    Runs as the caller, so the policies above still apply.
--    new_emoji = null removes the reaction.
------------------------------------------------------------
create function public.set_dare_reaction(
  target_dare_id bigint,
  target_comment_id bigint,
  new_emoji text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.dare_reactions
  where dare_id = target_dare_id
    and comment_id is not distinct from target_comment_id
    and user_id = (select auth.uid());

  if new_emoji is not null then
    insert into public.dare_reactions (dare_id, comment_id, emoji)
    values (target_dare_id, target_comment_id, new_emoji);
  end if;
end;
$$;

revoke execute on function public.set_dare_reaction(bigint, bigint, text) from public, anon;
grant execute on function public.set_dare_reaction(bigint, bigint, text) to authenticated;

------------------------------------------------------------
-- 4. Deleting a comment also removes its reactions
------------------------------------------------------------
create or replace function public.delete_dare_comment(target_comment_id bigint)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  c public.dare_comments;
  d public.dares;
begin
  select * into c from public.dare_comments where id = target_comment_id;
  if not found then
    raise exception 'comment_not_found';
  end if;

  select * into d from public.dares where id = c.dare_id;

  if not (
    me = c.author_id
    or me in (d.creator_id, d.assignee_id)
    or public.is_admin()
  ) then
    raise exception 'comment_delete_forbidden';
  end if;

  update public.dare_comments
  set body = '', deleted_at = now()
  where id = c.id and deleted_at is null;

  delete from public.dare_reactions where comment_id = c.id;
end;
$$;

------------------------------------------------------------
-- 5. Live updates. Full rows on delete, so the app's dare_id filter also
--    matches removed reactions.
------------------------------------------------------------
alter publication supabase_realtime add table public.dare_reactions;
alter table public.dare_reactions replica identity full;
