begin;

-- One reusable counter per account and action, removed with the account.
create table quad_private.action_limits (
  account_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  started_at timestamptz not null,
  used integer not null,
  primary key (account_id, action)
);
alter table quad_private.action_limits enable row level security;
revoke all on quad_private.action_limits from public, anon, authenticated;

create function quad_private.limit_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cap integer := tg_argv[0]::integer;
  span interval := tg_argv[1]::interval;
  at_time timestamptz := statement_timestamp();
begin
  if actor is null then return null; end if;
  insert into quad_private.action_limits as counter values(actor, tg_table_name, at_time, 1)
  on conflict (account_id, action) do update set
    started_at = case when counter.started_at + span <= at_time then at_time else counter.started_at end,
    used = case when counter.started_at + span <= at_time then 1 else counter.used + 1 end
  where counter.used < cap or counter.started_at + span <= at_time;
  if not found then
    raise sqlstate 'PT429' using message = 'Too many actions. Please wait a moment and try again.';
  end if;
  return null;
end $$;
revoke all on function quad_private.limit_write() from public, anon, authenticated;

create trigger quad_post_limit after insert on public.quad_posts
for each row execute function quad_private.limit_write('6','1 minute');
create trigger quad_reply_limit after insert on public.quad_replies
for each row execute function quad_private.limit_write('20','1 minute');
create trigger quad_chat_limit after insert on public.quad_messages
for each row execute function quad_private.limit_write('40','1 minute');
create trigger quad_reaction_limit after insert or delete on public.quad_reactions
for each row execute function quad_private.limit_write('90','1 minute');
create trigger quad_follow_limit after insert or delete on public.quad_follows
for each row execute function quad_private.limit_write('30','1 minute');
create trigger quad_profile_limit after update on public.quad_profiles
for each row execute function quad_private.limit_write('10','1 minute');
create trigger quad_photo_limit after insert on storage.objects
for each row when (new.bucket_id='quad-photos') execute function quad_private.limit_write('10','10 minutes');
commit;
