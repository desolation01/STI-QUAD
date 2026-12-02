begin;
alter table public.quad_profiles add column study_year text
  check(study_year in ('Grade 11','Grade 12','1st year','2nd year','3rd year','4th year','5th year','6th year or above'));

create function quad_private.valid_academics(course text, study_year text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(length(btrim(course)) between 1 and 50 and
    study_year in ('Grade 11','Grade 12','1st year','2nd year','3rd year','4th year','5th year','6th year or above'),false)
$$;

create or replace function public.quad_before_user_created(event jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
  select case
    when not (public.quad_registration_details(event->'user'->>'email')->>'allowed')::boolean
      then '{"error":{"http_code":403,"message":"Use a recognized STI campus email to register."}}'::jsonb
    when not quad_private.valid_academics(event#>>'{user,user_metadata,quad_course}',event#>>'{user,user_metadata,quad_year}')
      then '{"error":{"http_code":422,"message":"Enter your course and select your year level."}}'::jsonb
    else '{}'::jsonb end
$$;

create or replace function quad_private.enforce_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not (public.quad_registration_details(new.email)->>'allowed')::boolean then
    raise exception 'Use a recognized STI campus email to register.' using errcode='23514';
  end if;
  if tg_op='INSERT' and not quad_private.valid_academics(new.raw_user_meta_data->>'quad_course',new.raw_user_meta_data->>'quad_year') then
    raise exception 'Enter your course and select your year level.' using errcode='23514';
  end if;
  return new;
end $$;

-- Earlier accounts can complete the same fields during profile setup.
alter table public.quad_profiles alter column major drop default;
create function quad_private.set_academics() returns trigger
language plpgsql security definer set search_path='' as $$
declare metadata jsonb;
begin
  if tg_op='INSERT' and (new.major is null or new.study_year is null) then
    select raw_user_meta_data into metadata from auth.users where id=new.owner;
    new.major=coalesce(new.major,metadata->>'quad_course');
    new.study_year=coalesce(new.study_year,metadata->>'quad_year');
  end if;
  new.major=btrim(new.major);
  if not quad_private.valid_academics(new.major,new.study_year) then
    raise exception 'Enter your course and select your year level.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger quad_student_academics before insert or update of major,study_year on public.quad_profiles
  for each row execute function quad_private.set_academics();
grant insert(major,study_year),update(study_year) on public.quad_profiles to authenticated;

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
  select p.id,p.name,p.handle,p.major,p.study_year,p.bio,p.campus,''::text as avatar,false as guest,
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
