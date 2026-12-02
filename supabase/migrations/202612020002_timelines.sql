-- Filter timeline entries before pagination, including reposts and private bookmarks.
begin;
create function public.quad_timeline(view_kind text, view_key text, page_offset integer)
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

revoke all on function public.quad_timeline(text,text,integer) from public,anon,authenticated;
grant execute on function public.quad_timeline(text,text,integer) to authenticated;
notify pgrst,'reload schema';
commit;
