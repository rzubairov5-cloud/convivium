-- PartyAlbum: сообщения об ошибках при входе в альбом на английском.
-- Выполнить после schema.sql: Supabase → SQL Editor → New query → Run.
-- Меняется только текст ошибок, данные не затрагиваются.

begin;

create or replace function public.join_album(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_id uuid;
begin
  select id into found_id from public.albums where invite_code = upper(btrim(code));
  if found_id is null then
    raise exception 'No album found with this code';
  end if;
  insert into public.album_members (album_id, user_id)
  values (found_id, auth.uid())
  on conflict do nothing;
  return found_id;
end;
$$;

create or replace function public.join_open_album(target_album_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.albums where id = target_album_id and not is_private
  ) then
    raise exception 'This album doesn''t exist or is private';
  end if;
  insert into public.album_members (album_id, user_id)
  values (target_album_id, auth.uid())
  on conflict do nothing;
  return target_album_id;
end;
$$;

commit;
