begin;
create table public.quad_close_friends (
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  target bigint not null references public.quad_profiles on delete cascade,
  primary key(uid,target), check(uid<>target)
);
alter table public.quad_close_friends enable row level security;
revoke all on public.quad_close_friends from public,anon,authenticated;
grant select,insert(target),delete on public.quad_close_friends to authenticated;
create policy quad_friend_list on public.quad_close_friends for select to authenticated
  using(uid=(select public.quad_me()) or target=(select public.quad_me()));
create policy quad_friend_add on public.quad_close_friends for insert to authenticated with check(uid=(select public.quad_me()));
create policy quad_friend_remove on public.quad_close_friends for delete to authenticated using(uid=(select public.quad_me()));

create table public.quad_highlights (
  id bigint generated always as identity primary key,
  uid bigint not null default public.quad_me() references public.quad_profiles on delete cascade,
  archived boolean not null default false,
  body text not null default '' check(length(body)<=1200),
  photo bytea check(octet_length(photo) between 12 and 245760 and substring(photo from 1 for 3)=decode('ffd8ff','hex')),
  hours smallint not null check(hours in(1,12,24)),
  audience text not null check(audience in('public','private','close_friends')),
  created bigint not null default floor(extract(epoch from statement_timestamp())),
  expires bigint generated always as (created+hours::bigint*3600) stored,
  check(body ~ '[^[:space:]]' or photo is not null)
);
create index quad_highlights_expiry on public.quad_highlights(expires);
alter table public.quad_highlights enable row level security;
revoke all on public.quad_highlights from public,anon,authenticated;
grant select,insert(body,photo,hours,audience) on public.quad_highlights to authenticated;
create policy quad_highlight_add on public.quad_highlights for insert to authenticated with check(uid=(select public.quad_me()));
create policy quad_highlight_view on public.quad_highlights for select to authenticated using (
  not archived and expires>extract(epoch from statement_timestamp()) and (select public.quad_me()) is not null and
  (uid=(select public.quad_me()) or audience='public' or (audience='close_friends' and exists
    (select from public.quad_close_friends f where f.uid=quad_highlights.uid and f.target=(select public.quad_me()))))
);
create trigger quad_highlight_limit after insert on public.quad_highlights for each row execute function quad_private.limit_write('6','1 minute');
create trigger quad_friend_limit after insert or delete on public.quad_close_friends for each row execute function quad_private.limit_write('30','1 minute');
create function quad_private.prune_highlights() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from public.quad_highlights where not archived and expires<=extract(epoch from statement_timestamp());
  return null;
end $$;
revoke all on function quad_private.prune_highlights() from public,anon,authenticated;
create trigger quad_highlight_cleanup after insert on public.quad_highlights for each statement execute function quad_private.prune_highlights();
create trigger quad_highlight_changed after insert on public.quad_highlights for each row execute function public.quad_notify();
create trigger quad_friend_changed after insert or delete on public.quad_close_friends for each row execute function public.quad_notify();
alter table public.quad_posts add column archived boolean not null default false;
alter policy quad_post_read on public.quad_posts using(not archived and (select public.quad_me()) is not null);
create policy quad_replies_visible_parent on public.quad_replies as restrictive for select to authenticated
  using(exists(select from public.quad_posts p where p.id=pid));
create policy quad_reactions_visible_parent on public.quad_reactions as restrictive for select to authenticated
  using(exists(select from public.quad_posts p where p.id=pid));
create policy quad_reply_visible_insert on public.quad_replies as restrictive for insert to authenticated
  with check(exists(select from public.quad_posts p where p.id=pid));
create policy quad_react_visible_insert on public.quad_reactions as restrictive for insert to authenticated
  with check(exists(select from public.quad_posts p where p.id=pid));

drop trigger quad_reaction_limit on public.quad_reactions;
create trigger quad_reaction_limit after insert or delete on public.quad_reactions for each row
  when (pg_trigger_depth()=0) execute function quad_private.limit_write('90','1 minute');
create trigger quad_post_archive_limit after update of archived on public.quad_posts for each row execute function quad_private.limit_write('6','1 minute');
create trigger quad_highlight_archive_limit after update of archived on public.quad_highlights for each row execute function quad_private.limit_write('6','1 minute');

create function public.quad_archive_items() returns table(kind text,item_id bigint,body text,created bigint,expires bigint)
language sql stable security definer set search_path='' as $$
  select * from (
    select 'post'::text,p.id,p.body,p.created,null::bigint from public.quad_posts p where p.uid=(select public.quad_me()) and p.archived
    union all
    select 'highlight',h.id,h.body,h.created,h.expires from public.quad_highlights h where h.uid=(select public.quad_me()) and h.archived
  ) items order by created desc,id desc
$$;
create function public.quad_manage_item(kind text,item_id bigint,operation text) returns text
language plpgsql security definer set search_path='' as $$
declare me bigint := public.quad_me(); path text := '';
begin
  if me is null or operation is null or operation not in ('archive','restore','delete') then raise exception 'Invalid request'; end if;
  if kind='post' then
    if operation='delete' then
      delete from public.quad_posts where id=item_id and uid=me returning image_path into path;
    else
      update public.quad_posts set archived=(operation='archive') where id=item_id and uid=me and archived<>(operation='archive');
    end if;
  elsif kind='highlight' then
    if operation='delete' then delete from public.quad_highlights where id=item_id and uid=me;
    else update public.quad_highlights set archived=(operation='archive') where id=item_id and uid=me and archived<>(operation='archive') and expires>extract(epoch from statement_timestamp());
    end if;
  else raise exception 'Unknown item'; end if;
  if not found then raise exception 'This item is unavailable'; end if;
  return path;
end $$;
revoke all on function public.quad_manage_item(text,bigint,text),public.quad_archive_items() from public,anon,authenticated;
grant execute on function public.quad_manage_item(text,bigint,text),public.quad_archive_items() to authenticated;
notify pgrst,'reload schema';
commit;
