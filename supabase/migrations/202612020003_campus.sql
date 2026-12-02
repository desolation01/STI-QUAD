-- The campus catalog is public. Account emails stay in the Auth schema.
begin;
create function public.quad_campus_for_domain(mail_domain text)
returns text language sql immutable strict security invoker set search_path='' as $$
  select campus from (values
    ('alabang', 'STI College Alabang', true),
    ('alaminos', 'STI Alaminos', true),
    ('angeles', 'STI College Angeles', true),
    ('bacoor', 'STI College Bacoor', true),
    ('baguio', 'STI College Baguio', true),
    ('balagtas', 'STI College Balagtas', true),
    ('balayan', 'STI College Balayan', true),
    ('baliuag', 'STI College Baliuag', true),
    ('batangas', 'STI College Batangas', true),
    ('calamba', 'STI College Calamba', true),
    ('calbayog', 'STI Calbayog', true),
    ('caloocan', 'STI College Caloocan', true),
    ('carmona', 'STI College Carmona', false),
    ('cauayan', 'STI College Cauayan', true),
    ('cdo', 'STI College Cagayan De Oro', true),
    ('cotabato', 'STI College Cotabato', true),
    ('cubao', 'STI College Cubao', true),
    ('dagupan', 'STI College Dagupan', true),
    ('dasmarinas', 'STI College Dasmariñas', true),
    ('davao', 'STI College Davao', true),
    ('dumaguete', 'STI College Dumaguete', true),
    ('fairview', 'STI College Fairview', true),
    ('gensan', 'STI College General Santos', false),
    ('globalcity', 'STI College Global City', true),
    ('iligan', 'STI College Iligan', true),
    ('kalibo', 'STI College Kalibo', true),
    ('koronadal', 'STI College Koronadal', true),
    ('laoag', 'STI College Laoag', true),
    ('laspinas', 'STI College Las Piñas', true),
    ('legazpi', 'STI College Legazpi', true),
    ('lipa', 'STI College Lipa', true),
    ('lucena', 'STI College Lucena', true),
    ('maasin', 'STI Maasin', true),
    ('malaybalay', 'STI College Malaybalay', true),
    ('malolos', 'STI College Malolos', true),
    ('marikina', 'STI College Marikina', true),
    ('meycauayan', 'STI College Meycauayan', true),
    ('munoz', 'STI College Muñoz-EDSA', true),
    ('naga', 'STI College Naga', true),
    ('novaliches', 'STI College Novaliches', true),
    ('ormoc', 'STI College Ormoc', true),
    ('ortigas-cainta', 'STI College Ortigas-Cainta', true),
    ('pasay-edsa', 'STI College Pasay-EDSA', false),
    ('puertoprincesa', 'STI College Puerto Princesa', true),
    ('rosario', 'STI College Rosario', true),
    ('sanfernando', 'STI College San Fernando, Pampanga', true),
    ('sanjose', 'STI College San Jose', true),
    ('sanpablo', 'STI College San Pablo', true),
    ('santarosa', 'STI College Santa Rosa', true),
    ('sjdelmonte', 'STI College San Jose Del Monte', false),
    ('stacruz', 'STI College Sta. Cruz', false),
    ('stamaria', 'STI College Sta. Maria', true),
    ('stamesa', 'STI College Sta. Mesa', false),
    ('surigao', 'STI College Surigao', true),
    ('tacurong', 'STI College Tacurong', true),
    ('tagaytay', 'STI College Tagaytay', true),
    ('tagum', 'STI College Tagum', true),
    ('tanauan', 'STI College Tanauan', true),
    ('tanay', 'STI College Tanay', true),
    ('tarlac', 'STI College Tarlac', true),
    ('valencia', 'STI College Valencia', true),
    ('vigan', 'STI College Vigan', true),
    ('wnu', 'STI West Negros University', true)
  ) as schools(code,campus,legacy)
  where lower(btrim(mail_domain))=code||'.sti.edu.ph'
     or (legacy and lower(btrim(mail_domain))=code||'.sti.ph')
$$;
revoke all on function public.quad_campus_for_domain(text) from public;
grant execute on function public.quad_campus_for_domain(text) to anon,authenticated;

alter table public.quad_profiles add column campus text;
create function public.quad_assign_campus() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select public.quad_campus_for_domain(split_part(u.email,'@',-1))
    into new.campus from auth.users u
    where u.id=new.owner and u.email_confirmed_at is not null;
  return new;
end $$;
create trigger quad_assign_campus before insert on public.quad_profiles
  for each row execute function public.quad_assign_campus();

create function public.quad_sync_email_campus() returns trigger
language plpgsql security definer set search_path='' as $$
declare next_campus text;
begin
  if new.email_confirmed_at is not null then
    next_campus=public.quad_campus_for_domain(split_part(new.email,'@',-1));
  end if;
  update public.quad_profiles set campus=next_campus
    where owner=new.id and campus is distinct from next_campus;
  return new;
end $$;
revoke all on function public.quad_assign_campus(),public.quad_sync_email_campus()
  from public,anon,authenticated;
create trigger quad_sync_email_campus after update of email,email_confirmed_at on auth.users
  for each row when (old.email is distinct from new.email or
    old.email_confirmed_at is distinct from new.email_confirmed_at)
  execute function public.quad_sync_email_campus();

update public.quad_profiles p set campus=public.quad_campus_for_domain(split_part(u.email,'@',-1))
  from auth.users u where u.id=p.owner and u.email_confirmed_at is not null
  and public.quad_campus_for_domain(split_part(u.email,'@',-1)) is not null;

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
  select p.id,p.name,p.handle,p.major,p.bio,p.campus,''::text as avatar,false as guest,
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
