begin;

create schema if not exists quad_private;
revoke all on schema quad_private from public, anon, authenticated;
create table quad_private.registration_exceptions (
  email text primary key check (email=lower(btrim(email)))
);
alter table quad_private.registration_exceptions enable row level security;
revoke all on quad_private.registration_exceptions from public, anon, authenticated;

-- Mailbox names can contain several surname parts. A separate trailing number is a student identifier.
create function quad_private.mailbox_name(address text) returns text
language sql immutable strict set search_path='' as $$
  with mailbox as (select split_part(split_part(btrim(address),'@',1),'+',1) as local_part),
  words as (select regexp_replace(regexp_replace(local_part,'[._-]+[0-9]+$',''),'[._]+',' ','g') as label from mailbox)
  select case when btrim(label,' -') ~ '[^0-9 -]' then left(initcap(btrim(label,' -')),50) else 'Student' end from words
$$;

-- One source of truth for the form, Auth creation, and email changes.
create function public.quad_registration_details(candidate_email text) returns jsonb
language sql stable security definer set search_path='' as $$
  with candidate as (select lower(btrim(candidate_email)) as email),
  info as (
    select email, public.quad_campus_for_domain(split_part(email,'@',2)) as campus
    from candidate where length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'
  )
  select coalesce((select jsonb_build_object(
    'allowed', campus is not null or exists(select from quad_private.registration_exceptions x where x.email=info.email),
    'campus',campus, 'name',quad_private.mailbox_name(email)) from info),
    '{"allowed":false}'::jsonb)
$$;
revoke all on function public.quad_registration_details(text) from public;
grant execute on function public.quad_registration_details(text) to anon, authenticated;

create function public.quad_before_user_created(event jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
  select case when (public.quad_registration_details(event->'user'->>'email')->>'allowed')::boolean
    then '{}'::jsonb else '{"error":{"http_code":403,"message":"Use a recognized STI campus email to register."}}'::jsonb end
$$;
revoke all on function public.quad_before_user_created(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.quad_before_user_created(jsonb) to supabase_auth_admin;

-- Keep the invariant for email changes and installations before the dashboard hook is enabled.
create function quad_private.enforce_email() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not (public.quad_registration_details(new.email)->>'allowed')::boolean then
    raise exception 'Use a recognized STI campus email to register.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger quad_require_signup_email before insert on auth.users
  for each row execute function quad_private.enforce_email();
create trigger quad_require_changed_email before update of email,email_confirmed_at on auth.users
  for each row when (old.email is distinct from new.email or
    (old.email_confirmed_at is null and new.email_confirmed_at is not null))
  execute function quad_private.enforce_email();

create or replace function public.quad_assign_campus() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select public.quad_campus_for_domain(split_part(u.email,'@',-1)),quad_private.mailbox_name(u.email)
    into new.campus,new.name from auth.users u
    where u.id=new.owner and u.email_confirmed_at is not null;
  return new;
end $$;
create or replace function public.quad_sync_email_campus() returns trigger
language plpgsql security definer set search_path='' as $$
declare next_campus text; next_name text;
begin
  if new.email_confirmed_at is not null then
    next_campus=public.quad_campus_for_domain(split_part(new.email,'@',-1));
    next_name=quad_private.mailbox_name(new.email);
  end if;
  update public.quad_profiles set campus=next_campus,name=coalesce(next_name,name)
    where owner=new.id and (campus is distinct from next_campus or (next_name is not null and name<>next_name));
  return new;
end $$;
revoke update(name) on public.quad_profiles from authenticated;
update public.quad_profiles p set name=quad_private.mailbox_name(u.email) from auth.users u
  where u.id=p.owner and u.email_confirmed_at is not null and p.name<>quad_private.mailbox_name(u.email);
notify pgrst,'reload schema';
commit;
