-- Apply once, as the project owner, through the Supabase SQL Editor or CLI.
begin;

create table public.quad_profiles (
  id bigint generated always as identity primary key,
  owner uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  name text not null check (length(trim(name)) between 1 and 50),
  major text not null default 'Student' check (length(major) <= 50),
  bio text not null default '' check (length(bio) <= 220)
);

-- Verify against the Auth service's confirmed address, never user-editable metadata.
create function public.quad_verified() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null and email is not null) $$;

create function public.quad_me() returns bigint
language sql stable security definer set search_path = ''
as $$ select id from public.quad_profiles where owner=auth.uid() and public.quad_verified() $$;

create table public.quad_posts (
  id bigint generated always as identity primary key,
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  body text not null default '' check (length(body)<=1200),
  circle text not null check (circle in ('Campus Life','Study Hall','Creative Corner','Campus Events')),
  image_path text not null default '',
  created bigint not null default extract(epoch from now())::bigint,
  check (length(trim(body))>0 or length(image_path)>0)
);
create table public.quad_replies (
  id bigint generated always as identity primary key,
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  pid bigint not null references public.quad_posts on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1200),
  created bigint not null default extract(epoch from now())::bigint
);
create table public.quad_reactions (
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  pid bigint not null references public.quad_posts on delete cascade,
  kind text not null check (kind in ('like','repost','save')),
  created bigint not null default extract(epoch from now())::bigint,
  primary key(uid,pid,kind)
);
create table public.quad_follows (
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  target bigint not null references public.quad_profiles on delete cascade,
  primary key(uid,target), check(uid<>target)
);
create table public.quad_messages (
  id bigint generated always as identity primary key,
  sender bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  recipient bigint not null references public.quad_profiles on delete cascade,
  body text not null check(length(trim(body)) between 1 and 2000),
  seen boolean not null default false,
  created bigint not null default extract(epoch from now())::bigint,
  check(sender<>recipient)
);
create index quad_messages_recipient on public.quad_messages(recipient,id desc);
create index quad_messages_sender on public.quad_messages(sender,id desc);
create index quad_posts_author on public.quad_posts(uid,id desc);
create index quad_replies_post on public.quad_replies(pid);
create index quad_reactions_post on public.quad_reactions(pid,kind);
create index quad_follows_target on public.quad_follows(target);

alter table public.quad_profiles enable row level security;
alter table public.quad_posts enable row level security;
alter table public.quad_replies enable row level security;
alter table public.quad_reactions enable row level security;
alter table public.quad_follows enable row level security;
alter table public.quad_messages enable row level security;

revoke all on public.quad_profiles, public.quad_posts, public.quad_replies,
  public.quad_reactions, public.quad_follows, public.quad_messages from public,anon,authenticated;
grant select on public.quad_profiles,public.quad_posts,public.quad_replies,
  public.quad_reactions,public.quad_follows,public.quad_messages to authenticated;
grant insert(handle,name),update(name,bio,major) on public.quad_profiles to authenticated;
grant insert(body,circle,image_path) on public.quad_posts to authenticated;
grant insert(body,pid) on public.quad_replies to authenticated;
grant insert(pid,kind),delete on public.quad_reactions to authenticated;
grant insert(target),delete on public.quad_follows to authenticated;
grant insert(recipient,body),update(seen) on public.quad_messages to authenticated;

create policy quad_profile_read on public.quad_profiles for select to authenticated using ((select public.quad_verified()));
create policy quad_profile_create on public.quad_profiles for insert to authenticated
  with check (owner=(select auth.uid()) and (select public.quad_verified()));
create policy quad_profile_edit on public.quad_profiles for update to authenticated
  using (id=(select public.quad_me())) with check (id=(select public.quad_me()));

create policy quad_post_read on public.quad_posts for select to authenticated using ((select public.quad_me()) is not null);
create policy quad_post_write on public.quad_posts for insert to authenticated
  with check (uid=(select public.quad_me()) and (image_path='' or
    (split_part(image_path,'/',1)=(select auth.uid())::text
     and image_path ~ '^[0-9a-f-]+/[0-9a-f-]+\.(jpg|png|webp)$')));
create policy quad_reply_read on public.quad_replies for select to authenticated using ((select public.quad_me()) is not null);
create policy quad_reply_write on public.quad_replies for insert to authenticated with check (uid=(select public.quad_me()));
create policy quad_reaction_read on public.quad_reactions for select to authenticated
  using ((select public.quad_me()) is not null and (kind<>'save' or uid=(select public.quad_me())));
create policy quad_reaction_write on public.quad_reactions for insert to authenticated with check (uid=(select public.quad_me()));
create policy quad_reaction_remove on public.quad_reactions for delete to authenticated using (uid=(select public.quad_me()));
create policy quad_follow_read on public.quad_follows for select to authenticated using ((select public.quad_me()) is not null);
create policy quad_follow_write on public.quad_follows for insert to authenticated with check (uid=(select public.quad_me()));
create policy quad_follow_remove on public.quad_follows for delete to authenticated using (uid=(select public.quad_me()));
create policy quad_message_read on public.quad_messages for select to authenticated
  using ((select public.quad_me()) in (sender,recipient));
create policy quad_message_send on public.quad_messages for insert to authenticated with check (sender=(select public.quad_me()));
create policy quad_message_seen on public.quad_messages for update to authenticated
  using (recipient=(select public.quad_me())) with check (recipient=(select public.quad_me()) and seen);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('quad-photos','quad-photos',false,5000000,array['image/jpeg','image/png','image/webp']);
create policy quad_upload on storage.objects for insert to authenticated
  with check (bucket_id='quad-photos' and (select public.quad_me()) is not null
    and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy quad_photo_read on storage.objects for select to authenticated
  using (bucket_id='quad-photos' and (select public.quad_me()) is not null and
    ((storage.foldername(name))[1]=(select auth.uid())::text or
     exists(select 1 from public.quad_posts p where p.image_path=storage.objects.name)));
create policy quad_cleanup_upload on storage.objects for delete to authenticated
  using (bucket_id='quad-photos' and (select public.quad_me()) is not null
    and (storage.foldername(name))[1]=(select auth.uid())::text
    and not exists(select 1 from public.quad_posts p where p.image_path=storage.objects.name));

-- Only send invalidation events. The authenticated read below applies the caller's RLS.
create policy quad_receive_events on realtime.messages for select to authenticated
  using (extension='broadcast' and (select public.quad_me()) is not null and
    (select realtime.topic()) in ('quad:feed','quad:user:'||(select auth.uid())::text));

create function public.quad_notify() returns trigger
language plpgsql security definer set search_path='' as $$
declare item jsonb; private_ids bigint[]; account uuid;
begin
  if tg_op='DELETE' then item=to_jsonb(old); else item=to_jsonb(new); end if;
  if tg_table_name='quad_messages' then
    private_ids=array[(item->>'sender')::bigint,(item->>'recipient')::bigint];
  elsif tg_table_name='quad_reactions' and item->>'kind'='save' then
    private_ids=array[(item->>'uid')::bigint];
  else
    perform realtime.send('{}'::jsonb,'changed','quad:feed',true);
    return null;
  end if;
  for account in select owner from public.quad_profiles where id=any(private_ids) loop
    perform realtime.send('{}'::jsonb,'changed','quad:user:'||account::text,true);
  end loop;
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['quad_profiles','quad_posts','quad_replies','quad_reactions','quad_follows','quad_messages'] loop
    execute format('create trigger notify_quad after insert or update or delete on public.%I for each row execute function public.quad_notify()',t);
  end loop;
end $$;

-- Keep a shared-link post in the result even when it is older than the feed window.
create function public.quad_state(post_limit integer default 50, pinned_post bigint default null)
returns jsonb language sql stable security invoker set search_path='' as $$
with me as (select public.quad_me() as id),
recent as (select id from public.quad_posts order by id desc limit greatest(1,least(post_limit,1000))),
posts as (select p.* from public.quad_posts p where id in(select id from recent) or id=pinned_post),
people as (
  select p.id,p.name,p.handle,p.major,p.bio,''::text as avatar,false as guest,
    exists(select from public.quad_follows f,me where f.uid=me.id and f.target=p.id) as following,
    (select count(*) from public.quad_follows f where f.uid=p.id) as follows,
    (select count(*) from public.quad_follows f where f.target=p.id) as followers
  from public.quad_profiles p
),
feed as (
  select p.*, ''::text as location,
    (select count(*) from public.quad_reactions r where r.pid=p.id and r.kind='like') as likes,
    (select count(*) from public.quad_reactions r where r.pid=p.id and r.kind='repost') as reposts,
    exists(select from public.quad_reactions r,me where r.pid=p.id and r.uid=me.id and r.kind='like') as liked,
    exists(select from public.quad_reactions r,me where r.pid=p.id and r.uid=me.id and r.kind='repost') as reposted,
    exists(select from public.quad_reactions r,me where r.pid=p.id and r.uid=me.id and r.kind='save') as saved
  from posts p
)
select jsonb_build_object(
  'me',(select id from me),
  'people',coalesce((select jsonb_agg(to_jsonb(p) order by id) from people p),'[]'),
  'posts',coalesce((select jsonb_agg(to_jsonb(p) order by id desc) from feed p),'[]'),
  'more',exists(select from public.quad_posts where id<(select min(id) from recent)),
  'replies',coalesce((select jsonb_agg(to_jsonb(r) order by id) from public.quad_replies r where pid in(select id from posts)),'[]'),
  'reposts',coalesce((select jsonb_agg(to_jsonb(r) order by created desc) from public.quad_reactions r where kind='repost' and pid in(select id from posts)),'[]'),
  'messages',coalesce((select jsonb_agg(to_jsonb(m) order by id) from public.quad_messages m),'[]'),
  'circles',jsonb_build_array('Campus Life','Study Hall','Creative Corner','Campus Events')
) where (select id from me) is not null
$$;

revoke all on function public.quad_notify(),public.quad_verified(),public.quad_me(),public.quad_state(integer,bigint) from public,anon,authenticated;
grant execute on function public.quad_verified(),public.quad_me(),public.quad_state(integer,bigint) to authenticated;
notify pgrst,'reload schema';
commit;
