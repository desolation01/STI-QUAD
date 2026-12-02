begin;
alter table public.quad_profiles
  add column avatar_path text not null default '' check (avatar_path='' or
    avatar_path ~ ('^' || owner::text || '/profile/[0-9a-f-]{36}\.(jpg|png|webp)$')),
  add column banner_path text not null default '' check (banner_path='' or
    banner_path ~ ('^' || owner::text || '/profile/[0-9a-f-]{36}\.(jpg|png|webp)$'));
grant update(avatar_path,banner_path) on public.quad_profiles to authenticated;
create index quad_avatar_path_idx on public.quad_profiles(avatar_path) where avatar_path<>'';
create index quad_banner_path_idx on public.quad_profiles(banner_path) where banner_path<>'';
create policy quad_profile_photo_read on storage.objects for select to authenticated
  using (bucket_id='quad-photos' and (select public.quad_me()) is not null
    and exists(select from public.quad_profiles p where p.avatar_path=storage.objects.name or p.banner_path=storage.objects.name));
create policy quad_keep_profile_photos on storage.objects as restrictive for delete to authenticated
  using (bucket_id<>'quad-photos' or not exists(select from public.quad_profiles p
    where p.avatar_path=storage.objects.name or p.banner_path=storage.objects.name));
create or replace function public.quad_timeline(view_kind text, view_key text, page_offset integer)
returns jsonb language sql stable security invoker set search_path='' as $$
with me as (select public.quad_me() as id),
following as (select f.target from public.quad_follows f,me where f.uid=me.id),
matching as (
  select p.id, greatest(p.created, coalesce(repost.latest, 0)) as activity,
    case when view_kind='recommended' then
      (select count(*)*90 from public.quad_reactions r where r.pid=p.id and r.kind='like') +
      case when p.uid in (select target from following) then 480 else 0 end
    else 0 end as boost
  from public.quad_posts p
  left join lateral (
    select max(r.created) as latest from public.quad_reactions r
    where r.pid=p.id and r.kind='repost' and case view_kind
      when 'profile' then r.uid::text=view_key
      when 'following' then r.uid in (select target from following)
      else false end
  ) repost on true
  where case view_kind
    when 'post' then p.id::text=view_key
    when 'profile' then p.uid::text=view_key or repost.latest is not null
    when 'following' then p.uid in (select target from following) or repost.latest is not null
    when 'bookmarks' then exists(select from public.quad_reactions r,me where r.pid=p.id and r.uid=me.id and r.kind='save')
    when 'space' then p.circle=view_key
    when 'search' then strpos(lower(p.body||' #'||replace(p.circle,' ','')||' '||
      (select name from public.quad_profiles author where author.id=p.uid)),lower(trim(view_key)))>0
    else true end
),
page as (
  select id, activity+boost as rank from matching order by rank desc,id desc
  offset greatest(0,page_offset) limit 51
),
posts as (select p.* from public.quad_posts p where id in(select id from page order by rank desc,id desc limit 50)),
people as (
  select p.id,p.name,p.handle,p.major,p.study_year,p.bio,p.campus,p.avatar_path,p.banner_path,false as guest,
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
  'more',(select count(*)>50 from page),
  'replies',coalesce((select jsonb_agg(to_jsonb(r) order by id) from public.quad_replies r where pid in(select id from posts)),'[]'),
  'reposts',coalesce((select jsonb_agg(to_jsonb(r) order by created desc) from public.quad_reactions r where kind='repost' and pid in(select id from posts)),'[]'),
  'messages',coalesce((select jsonb_agg(to_jsonb(m) order by id) from public.quad_messages m),'[]'),
  'commentAlerts',coalesce((select jsonb_agg(to_jsonb(a) order by id desc) from (
    select r.id,r.uid,r.pid from public.quad_replies r join public.quad_posts p on p.id=r.pid,me
    where p.uid=me.id and r.uid<>me.id order by r.id desc limit 8
  ) a),'[]'),
  'circles',jsonb_build_array('Campus Life','Study Hall','Creative Corner','Campus Events')
) where (select id from me) is not null
$$;

notify pgrst,'reload schema';
commit;
