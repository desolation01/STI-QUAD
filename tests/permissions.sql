alter table auth.users alter column raw_user_meta_data set default '{"quad_course":"BS Information Technology","quad_year":"2nd year"}';
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-0000-0000-000000000001','a@cubao.sti.edu.ph',now()),
('00000000-0000-0000-0000-000000000002','b@cubao.sti.edu.ph',now()),
('00000000-0000-0000-0000-000000000003','c@cubao.sti.edu.ph',now()),
('00000000-0000-0000-0000-000000000004','new@cubao.sti.edu.ph',null);
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$begin
 begin insert into public.quad_profiles(name,handle) values('Pending','pending');raise exception 'Unverified write allowed';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into quad_profiles(name,handle) values('A','student_a');
insert into quad_posts(body,circle) values('My first post','Campus Life');
insert into storage.objects(bucket_id,name) values('quad-photos',auth.uid()::text||'/aaaaaaaa.jpg');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into quad_profiles(name,handle) values('B','student_b');
insert into quad_messages(recipient,body) values((select id from quad_profiles where handle='student_a'),'Private message');
insert into quad_reactions(pid,kind) values(1,'save');
insert into quad_replies(pid,body) values(1,'Test reply');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
insert into quad_profiles(name,handle) values('C','student_c');
do $$begin
 if exists(select from quad_messages) or exists(select from quad_reactions where kind='save') or exists(select from storage.objects) then raise exception 'Private data exposed';end if;
 if jsonb_array_length(quad_state()->'messages')<>0 or jsonb_array_length(quad_state()->'posts')<>1 then raise exception 'Bad state';end if;
 update quad_profiles set bio='unexpected' where handle='student_a'; if found then raise exception 'Third party edited profile';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
update quad_messages set seen=true;
do $$begin
 if not exists(select from quad_messages where seen) then raise exception 'Recipient could not read or mark seen';end if;
end$$;

-- The first post remains reachable after a busy feed moves it off page one.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
reset role;
select set_config('request.jwt.claim.sub','',false);
insert into quad_posts(uid,body,circle)
  select p.id,'Newer post ' || n,'Campus Life' from generate_series(1,60) n
  cross join quad_profiles p where p.owner='00000000-0000-0000-0000-000000000003';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into quad_follows(target) select id from quad_profiles where handle='student_a';
insert into quad_reactions(pid,kind) values(1,'repost');
do $$
declare timeline jsonb; scoped text;
begin
  foreach scoped in array array['following','bookmarks','search','post','profile'] loop
    timeline=quad_timeline(scoped,case scoped when 'search' then 'my first post'
      when 'profile' then quad_me()::text when 'post' then '1' else '' end,0);
    if not (timeline->'posts' @> '[{"id":1}]') then
      raise exception 'Missing older post on %',scoped;
    end if;
  end loop;
  timeline=quad_timeline('newest','',0);
  if jsonb_array_length(timeline->'posts')<>50 or not (timeline->>'more')::boolean then
    raise exception 'Invalid first page';
  end if;
  timeline=quad_timeline('newest','',50);
  if jsonb_array_length(timeline->'posts')<>11 or (timeline->>'more')::boolean
    or not (timeline->'posts' @> '[{"id":1}]') then raise exception 'Invalid older page'; end if;
end $$;

-- A confirmed address supplies the campus. Changing it also updates older posts' author labels.
reset role;
insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-0000-0000-000000000005','fixture@GLOBALCITY.STI.EDU.PH',now());
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
insert into quad_profiles(name,handle) values('Campus fixture','campus_fixture');
insert into quad_posts(body,circle) values('Campus label test','Campus Life');
do $$begin
  if (select campus from quad_profiles where id=quad_me()) is distinct from 'STI College Global City' then
    raise exception 'Campus was not assigned at profile creation'; end if;
  if has_column_privilege('authenticated','public.quad_profiles','campus','UPDATE') then
    raise exception 'Campus must come from confirmed email'; end if;
end$$;
reset role;
update auth.users set email='fixture@cdo.sti.edu.ph' where id='00000000-0000-0000-0000-000000000005';
set role authenticated;
do $$begin
  if not (quad_timeline('profile',quad_me()::text,0)->'people' @> '[{"handle":"campus_fixture","campus":"STI College Cagayan De Oro"}]') then
    raise exception 'Timeline did not update campus after email change'; end if;
end$$;
reset role;
update auth.users set email_confirmed_at=null where id='00000000-0000-0000-0000-000000000005';
do $$begin
  if (select campus from quad_profiles where handle='campus_fixture') is not null then
    raise exception 'Unconfirmed account retained campus'; end if;
end$$;
set role anon;
do $$begin
  if public.quad_campus_for_domain('sjdelmonte.sti.edu.ph') is distinct from 'STI College San Jose Del Monte'
    or public.quad_campus_for_domain('cubao.sti.ph') is distinct from 'STI College Cubao'
    or public.quad_campus_for_domain('sti.edu.ph') is not null
    or public.quad_campus_for_domain('unlisted.sti.edu.ph') is not null
    or public.quad_campus_for_domain('cubao.sti.edu.ph.example.org') is not null then
    raise exception 'Campus domain lookup mismatch';
  end if;
end$$;

-- Test-only exceptions exercise exact matching without publishing the production list.
reset role;
insert into quad_private.registration_exceptions values('approved.fixture@example.test');
do $$
declare rejected text; result jsonb;
begin
  foreach rejected in array array['bad@example.test','student@sti.edu.ph','student@sti.ph',
    'student@unknown.sti.edu.ph','student@cubao.sti.edu.ph.example.test',
    'approved.fixture+campus@example.test','approvedfixture@example.test','a@b@cubao.sti.edu.ph'] loop
    result=public.quad_before_user_created(jsonb_build_object('user',jsonb_build_object('email',rejected)));
    if result->'error'->>'http_code' is distinct from '403' then raise exception 'Expected hook rejection'; end if;
    begin
      insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),rejected,null);
      raise exception 'Ineligible address created an account';
    exception when check_violation then null; end;
  end loop;
  if not (quad_registration_details('Approved.Fixture@Example.Test')->>'allowed')::boolean
     or quad_registration_details('Approved.Fixture@Example.Test')->>'campus' is not null then
    raise exception 'Exact exception was not accepted'; end if;
  if quad_registration_details('maria.de_los.santos.123456@cubao.sti.edu.ph')->>'name' <> 'Maria De Los Santos'
     or quad_registration_details('demo240@example.test')->>'name' <> 'Demo240' then raise exception 'Incorrect name formatting'; end if;
  insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-0000-0000-000000000006','maria.santos.123456@cubao.sti.ph',now());
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
insert into quad_profiles(handle) values('email_name');
do $$begin
  if not exists(select from quad_profiles where handle='email_name' and name='Maria Santos' and campus='STI College Cubao')
    or has_column_privilege('authenticated','public.quad_profiles','name','UPDATE')
    or has_schema_privilege('anon','quad_private','USAGE') then raise exception 'Invalid name or exception-list permissions'; end if;
end $$;
reset role;
update auth.users set email='ana.marie@globalcity.sti.edu.ph' where id='00000000-0000-0000-0000-000000000006';
do $$begin
  if not exists(select from quad_profiles where handle='email_name' and name='Ana Marie' and campus='STI College Global City') then
    raise exception 'Email change failed to update profile'; end if;
  begin
    update auth.users set email='student@example.test' where id='00000000-0000-0000-0000-000000000006';
    raise exception 'Invalid email change accepted';
  exception when check_violation then null; end;
end $$;

do $$
declare data jsonb; result jsonb;
begin
  foreach data in array array['{}'::jsonb,'{"quad_year":"2nd year","quad_course":" "}'::jsonb,
    '{"quad_course":"BSIT","quad_year":"unknown"}'::jsonb] loop
    result=public.quad_before_user_created(jsonb_build_object('user',jsonb_build_object(
      'email','person@cubao.sti.edu.ph','user_metadata',data)));
    if result->'error'->>'http_code' is distinct from '422' then raise exception 'Auth accepted incomplete academics'; end if;
    begin
      insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'person@cubao.sti.edu.ph',data);
      raise exception 'Incomplete academics allowed';
    exception when check_violation then null; end;
  end loop;
  if public.quad_before_user_created('{"user":{"email":"approved.fixture@example.test","user_metadata":{"quad_course":"STEM","quad_year":"Grade 11"}}}')<>'{}'::jsonb
    then raise exception 'Valid signup rejected'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
do $$begin
  if not (quad_timeline('profile',quad_me()::text,0)->'people' @> '[{"handle":"email_name","major":"BS Information Technology","study_year":"2nd year"}]') then
    raise exception 'Signup course and year missing from profile'; end if;
  update quad_profiles set major='Computer Science',study_year='3rd year' where id=quad_me();
  insert into quad_posts(body,circle) values('From Study Hall','Study Hall');
  if not (quad_timeline('space','Study Hall',0)->'posts' @> '[{"body":"From Study Hall","circle":"Study Hall"}]') then
    raise exception 'Post missing from its space'; end if;
  if quad_timeline('space','Campus Life',0)->'posts' @> '[{"body":"From Study Hall"}]' then
    raise exception 'Post appeared in the wrong space'; end if;
end $$;

-- This account has already posted once. The seventh post must roll back.
insert into quad_posts(body,circle) select 'limit test ' || n,'Study Hall' from generate_series(1,5) n;
do $$begin
  insert into quad_posts(body,circle) values('over budget','Study Hall');
  raise exception 'Post limit missing';
exception when sqlstate 'PT429' then null; end $$;
update quad_profiles set bio='Other actions remain available' where id=quad_me();
reset role;
update quad_private.action_limits set started_at=now()-interval '61 seconds'
where account_id='00000000-0000-0000-0000-000000000006' and action='quad_posts';
set role authenticated;
insert into quad_posts(body,circle) values('Window reopened','Study Hall');

-- Profile images survive refresh, can be viewed by peers, and remain owner-editable.
do $$
declare path text := auth.uid()::text || '/profile/' || gen_random_uuid()::text || '.jpg';
begin
  insert into storage.objects(bucket_id,name) values('quad-photos',path);
  update quad_profiles set avatar_path=path,banner_path=path,bio='Updated bio' where id=quad_me();
  if not exists(select from jsonb_array_elements(quad_timeline('profile',quad_me()::text,0)->'people') p
    where p->>'avatar_path'=path and p->>'banner_path'=path and p->>'bio'='Updated bio')
    then raise exception 'Profile media missing'; end if;
  delete from storage.objects where name=path;
  if found then raise exception 'Active photo deleted'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
  if not exists(select from storage.objects where name=path) then raise exception 'Peer cannot view profile image'; end if;
  update quad_profiles set banner_path='' where avatar_path=path;
  if found then raise exception 'Peer edited another banner'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',true);
  update quad_profiles set avatar_path='',banner_path='' where id=quad_me();
  delete from storage.objects where name=path;
  if not found then raise exception 'Replaced photo retained'; end if;
end $$;
