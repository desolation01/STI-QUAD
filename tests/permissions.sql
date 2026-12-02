insert into auth.users values
('00000000-0000-0000-0000-000000000001','a@example.test',now()),
('00000000-0000-0000-0000-000000000002','b@example.test',now()),
('00000000-0000-0000-0000-000000000003','c@example.test',now()),
('00000000-0000-0000-0000-000000000004','new@example.test',null);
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
 update quad_profiles set name='unexpected' where handle='student_a'; if found then raise exception 'Third party edited profile';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
update quad_messages set seen=true;
do $$begin
 if not exists(select from quad_messages where seen) then raise exception 'Recipient could not read or mark seen';end if;
end$$;

-- The first post remains reachable after a busy feed moves it off page one.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
insert into quad_posts(body,circle)
  select 'Newer post ' || n,'Campus Life' from generate_series(1,60) n;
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
insert into auth.users values('00000000-0000-0000-0000-000000000005','fixture@GLOBALCITY.STI.EDU.PH',now());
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
