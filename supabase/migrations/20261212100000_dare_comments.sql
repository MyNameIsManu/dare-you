-- Comments on dares
--
-- Who may do what:
--   Read    everyone who can see the dare (the dares RLS decides that, so
--           comments are never more public than their dare)
--   Write   the dare's creator and recipient, and friends of the recipient
--           (as long as they can see the dare). Friends of only the creator
--           can read along but not write: the recipient is the one doing the
--           dare, so their friends are the ones cheering them on.
--   Delete  the comment's author, the dare's creator and recipient, admins
--
-- Rules:
--   - Plain text, 1–1000 characters, no line breaks or other control characters
--   - At most 50 comments per hour and person (admins: no limit)
--   - Not editable. Deleting clears the text and keeps the row, so replies
--     stay readable under "Comment deleted".
--   - A reply points to its parent comment, which must be on the same dare.
--
-- The dare's description is not stored as a comment: the app pins it above
-- the comments. Replying to it simply means writing a top-level comment.

------------------------------------------------------------
-- 1. Table
------------------------------------------------------------
create table public.dare_comments (
  id bigint generated always as identity primary key,
  dare_id bigint not null references public.dares (id) on delete cascade,
  author_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- The comment this one replies to (null = top level)
  parent_id bigint,
  body text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,

  -- Lets replies reference (dare_id, id), so a reply can't hop to another dare
  unique (dare_id, id),
  foreign key (dare_id, parent_id)
    references public.dare_comments (dare_id, id) on delete cascade,

  constraint dare_comments_body_check check (
    case
      when deleted_at is null then
        char_length(body) between 1 and 1000
        and body = btrim(body)
        and body !~ '[[:cntrl:]]'
      else body = ''
    end
  )
);

create index dare_comments_dare_idx on public.dare_comments (dare_id, created_at);
create index dare_comments_author_idx on public.dare_comments (author_id, created_at);

------------------------------------------------------------
-- 2. May the signed-in user write on this dare?
--    Runs as the caller (security invoker): if the dares RLS hides the dare,
--    the answer is no. Used by the insert policy and by the app.
------------------------------------------------------------
create function public.can_comment_on_dare(target_dare_id bigint)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.dares d
    where d.id = target_dare_id
      and (
        (select auth.uid()) in (d.creator_id, d.assignee_id)
        or public.are_friends((select auth.uid()), d.assignee_id)
      )
  );
$$;

revoke execute on function public.can_comment_on_dare(bigint) from public, anon;
grant execute on function public.can_comment_on_dare(bigint) to authenticated;

------------------------------------------------------------
-- 3. Row Level Security
------------------------------------------------------------
alter table public.dare_comments enable row level security;

create policy "See comments on visible dares"
  on public.dare_comments for select to authenticated
  using (
    exists (select 1 from public.dares d where d.id = dare_id)
  );

create policy "Write comments where allowed"
  on public.dare_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_comment_on_dare(dare_id)
  );

-- No update or delete policies: deleting goes through delete_dare_comment()

-- Clients only send the dare, the parent and the text. The author comes from
-- the default (auth.uid()), the timestamps from the trigger below.
revoke all on public.dare_comments from anon, authenticated;
grant select on public.dare_comments to authenticated;
grant insert (dare_id, parent_id, body) on public.dare_comments to authenticated;

------------------------------------------------------------
-- 4. New comments: server time, and at most 50 per hour
------------------------------------------------------------
create function public.enforce_comment_limit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  oldest_in_window timestamptz;
  recent integer;
begin
  -- No backdating (would get around the limit) and no pre-deleted rows
  new.created_at := now();
  new.deleted_at := null;

  -- Admins and server-side inserts (SQL editor) have no limit
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  -- Comments sent at the same moment must not all slip through
  perform pg_advisory_xact_lock(hashtextextended('comments:' || new.author_id::text, 0));

  select count(*), min(created_at)
  into recent, oldest_in_window
  from public.dare_comments
  where author_id = new.author_id
    and created_at > now() - interval '1 hour';

  if recent >= 50 then
    raise exception 'comment_rate_limit'
      using hint = to_char(
        (oldest_in_window + interval '1 hour') at time zone 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS"Z"'
      );
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_comment_limit() from public, anon, authenticated;

create trigger enforce_comment_limit
  before insert on public.dare_comments
  for each row execute function public.enforce_comment_limit();

------------------------------------------------------------
-- 5. Delete a comment: clears the text, keeps the row for its replies
------------------------------------------------------------
create function public.delete_dare_comment(target_comment_id bigint)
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
end;
$$;

revoke execute on function public.delete_dare_comment(bigint) from public, anon;
grant execute on function public.delete_dare_comment(bigint) to authenticated;

------------------------------------------------------------
-- 6. Live updates: new and deleted comments show up while the dare is open
--    (RLS still decides who receives which change)
------------------------------------------------------------
alter publication supabase_realtime add table public.dare_comments;
