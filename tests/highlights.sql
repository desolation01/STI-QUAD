-- Run after the existing fixtures in the disposable cluster.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
insert into quad_close_friends(target) select id from quad_profiles where handle='student_a';
insert into quad_highlights(body,hours,audience) values('campus',1,'public'),('friends',12,'close_friends'),('mine',24,'private');
select quad_manage_item('highlight',id,'archive') from quad_highlights where body='mine';
do $$begin
  if (select count(*) from quad_archive_items() where kind='highlight')<>1 then raise exception 'Archive missing';end if;
  perform quad_manage_item('highlight',(select item_id from quad_archive_items() where kind='highlight'),'restore');
  if (select count(*) from quad_highlights)<>3 then raise exception 'Owner visibility wrong';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$begin
  if (select count(*) from quad_highlights)<>2 then raise exception 'Friend visibility wrong';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$begin
  if (select count(*) from quad_highlights)<>1 then raise exception 'Peer visibility wrong';end if;
  if exists(select from quad_archive_items()) then raise exception 'Archive leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
select quad_manage_item('post',id,'archive') from quad_posts where body='From Study Hall';
do $$declare pid bigint;begin
  if exists(select from quad_posts where body='From Study Hall') then raise exception 'Archived post in timeline';end if;
  select item_id into strict pid from quad_archive_items() where kind='post' and body='From Study Hall';
  perform quad_manage_item('post',pid,'restore');
  if not exists(select from quad_posts where id=pid) then raise exception 'Restore failed';end if;
  perform quad_manage_item('post',pid,'delete');
  if exists(select from quad_posts where id=pid) then raise exception 'Delete failed';end if;
  perform quad_manage_item('highlight',(select id from quad_highlights where body='mine'),'delete');
end $$;
reset role;
update quad_highlights set created=created-hours*3600-1;
set role authenticated;
do $$begin if exists(select from quad_highlights) then raise exception 'Expired story visible';end if; end $$;
