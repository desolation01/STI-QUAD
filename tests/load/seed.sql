alter table auth.users alter column raw_user_meta_data set default '{"quad_course":"BS Information Technology","quad_year":"2nd year"}';
insert into auth.users(id,email,email_confirmed_at) select md5('quad-fixture-'||g)::uuid,'qa'||g||'@'||(array['cubao','globalcity','cdo','sjdelmonte'])[1+g%4]||'.sti.edu.ph',now() from generate_series(1,500) g;
insert into public.quad_profiles(owner,handle,name,major,bio)
select md5('quad-fixture-'||g)::uuid,'student_'||g,'Test student '||g,'Information Technology','Campus load-test fixture.' from generate_series(1,500) g order by g;
insert into public.quad_posts(uid,body,circle,created) select 1+(g-1)%500, 'Study group meetup #campus '||g, (array['Campus Life','Study Hall','Creative Corner','Campus Events'])[1+g%4],1700000000+g*60 from generate_series(1,5000) g;
insert into public.quad_follows select u,1+(u-1+n)%500 from generate_series(1,500) u cross join generate_series(1,20) n;
insert into public.quad_reactions(uid,pid,kind) select 1+(p+n)%500,p,k from generate_series(1,5000) p cross join generate_series(1,4) n cross join lateral (select case n when 3 then 'repost' when 4 then 'save' else 'like' end k) a;
insert into public.quad_replies(uid,pid,body) select 1+g%500, g,'Meet at the library '||g from generate_series(1,3000) g;
insert into public.quad_messages(sender,recipient,body) select 1+g%500,1+(g+1)%500,'A study group message '||g from generate_series(1,5000) g;
analyze;
