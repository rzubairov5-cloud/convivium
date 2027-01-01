-- PartyAlbum: имя и аватарка, которые видят другие гости.
-- Выполнить ОДИН раз после 04: Supabase → SQL Editor → New query → Run.
-- Если что-то пойдёт не так, begin/commit отменят всё сразу, и база останется прежней.

begin;

-- ---------------------------------------------------------------
-- 1. Таблица
-- ---------------------------------------------------------------

create table public.profiles (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  avatar_path text unique,
  created_at  timestamptz not null default now(),
  -- Аватарка обязана лежать в папке своего владельца.
  check (avatar_path is null or starts_with(avatar_path, user_id::text || '/'))
);

-- ---------------------------------------------------------------
-- 2. Кого видит текущий пользователь
-- ---------------------------------------------------------------

-- Участники его альбомов и авторы фото в них: автор мог уже выйти из альбома, а фото осталось.
create function private.my_fellow_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select user_id from public.album_members
  where album_id in (select private.my_album_ids())
  union
  select uploaded_by from public.photos
  where album_id in (select private.my_album_ids()) and uploaded_by is not null;
$$;

revoke execute on function private.my_fellow_ids() from public;
grant execute on function private.my_fellow_ids() to authenticated;

-- ---------------------------------------------------------------
-- 3. Права и Row Level Security
-- ---------------------------------------------------------------

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (name, avatar_path), update (name, avatar_path) on public.profiles to authenticated;

alter table public.profiles enable row level security;

create policy "Профиль видят владелец и гости его альбомов"
  on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or user_id in (select private.my_fellow_ids()));

create policy "Пользователь создаёт только свой профиль"
  on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Пользователь меняет только свой профиль"
  on public.profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- 4. Storage: закрытый бакет для аватарок. Путь: id владельца / имя файла
-- ---------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg']); -- не больше 2 МБ

create policy "avatars: видят владелец и гости его альбомов"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (storage.foldername(name))[1] in (select id::text from private.my_fellow_ids() as id)
    )
  );

create policy "avatars: загружает только владелец"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: удаляет только владелец"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
