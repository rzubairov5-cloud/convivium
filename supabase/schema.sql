-- PartyAlbum: таблицы, хранилище фото и правила доступа.
-- Выполнить ОДИН раз целиком: Supabase → SQL Editor → New query → Run.
-- Если что-то пойдёт не так, begin/commit отменят всё сразу, и база останется прежней.

begin;

-- ---------------------------------------------------------------
-- 1. Служебная схема: её функции недоступны напрямую из приложения
-- ---------------------------------------------------------------

create schema private;
grant usage on schema private to authenticated;

-- Случайный код из 8 символов, без похожих друг на друга 0/O и 1/I.
create function private.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(r.bytes, i) % 32 + 1, 1), ''
  )
  from (select uuid_send(gen_random_uuid()) as bytes) r,
       unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i;
$$;

-- ---------------------------------------------------------------
-- 2. Таблицы
-- ---------------------------------------------------------------

create table public.albums (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 1 and 100),
  is_private  boolean not null default true,
  invite_code text not null unique default private.new_invite_code(),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.album_members (
  album_id  uuid not null references public.albums (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (album_id, user_id)
);

create table public.photos (
  id           uuid primary key default gen_random_uuid(),
  album_id     uuid not null references public.albums (id) on delete cascade,
  uploaded_by  uuid default auth.uid() references auth.users (id) on delete set null,
  storage_path text not null unique,
  created_at   timestamptz not null default now()
);

create index albums_created_by_idx on public.albums (created_by);
create index album_members_user_id_idx on public.album_members (user_id);
create index photos_album_id_created_at_idx on public.photos (album_id, created_at desc);
create index photos_uploaded_by_idx on public.photos (uploaded_by);

-- ---------------------------------------------------------------
-- 3. Функции
-- ---------------------------------------------------------------

-- Альбомы, в которых состоит текущий пользователь. На ней держатся все правила ниже.
create function private.my_album_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select album_id from public.album_members where user_id = (select auth.uid());
$$;

-- Создатель альбома сразу становится его участником.
create function private.add_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.album_members (album_id, user_id) values (new.id, new.created_by);
  end if;
  return new;
end;
$$;

create trigger albums_add_creator
  after insert on public.albums
  for each row execute function private.add_creator_as_member();

-- Вход по коду. Возвращает id альбома.
create function public.join_album(code text)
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
    raise exception 'Альбом с таким кодом не найден';
  end if;
  insert into public.album_members (album_id, user_id)
  values (found_id, auth.uid())
  on conflict do nothing;
  return found_id;
end;
$$;

-- Вход без кода, по ссылке с id. Работает только для НЕприватных альбомов.
create function public.join_open_album(target_album_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.albums where id = target_album_id and not is_private
  ) then
    raise exception 'Альбом не найден или закрыт';
  end if;
  insert into public.album_members (album_id, user_id)
  values (target_album_id, auth.uid())
  on conflict do nothing;
  return target_album_id;
end;
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.new_invite_code(), private.my_album_ids() to authenticated;

revoke execute on function public.join_album(text), public.join_open_album(uuid) from public, anon;
grant execute on function public.join_album(text), public.join_open_album(uuid) to authenticated;

-- ---------------------------------------------------------------
-- 4. Какие действия вообще разрешены приложению
-- ---------------------------------------------------------------

-- Сначала забираем всё, потом выдаём только нужное вошедшим пользователям.
revoke all on public.albums, public.album_members, public.photos from anon, authenticated;

grant select, delete on public.albums to authenticated;
grant insert (title, is_private), update (title, is_private) on public.albums to authenticated;

grant select, delete on public.album_members to authenticated;

grant select, delete on public.photos to authenticated;
grant insert (album_id, storage_path) on public.photos to authenticated;

-- ---------------------------------------------------------------
-- 5. Row Level Security: какие именно строки доступны
-- ---------------------------------------------------------------

alter table public.albums enable row level security;
alter table public.album_members enable row level security;
alter table public.photos enable row level security;

-- Альбомы
create policy "Участники видят альбом"
  on public.albums for select to authenticated
  using (created_by = (select auth.uid()) or id in (select private.my_album_ids()));

create policy "Пользователь создаёт альбом от своего имени"
  on public.albums for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy "Создатель меняет альбом"
  on public.albums for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

create policy "Создатель удаляет альбом"
  on public.albums for delete to authenticated
  using (created_by = (select auth.uid()));

-- Участники. Добавить строку напрямую нельзя: только через функции входа.
create policy "Участники видят друг друга"
  on public.album_members for select to authenticated
  using (album_id in (select private.my_album_ids()));

create policy "Участник выходит сам или его удаляет создатель"
  on public.album_members for delete to authenticated
  using (
    case when user_id = (select auth.uid())
      -- Сам создатель выйти не может: он удаляет альбом целиком.
      then not exists (
        select 1 from public.albums a
        where a.id = album_id and a.created_by = (select auth.uid())
      )
      else exists (
        select 1 from public.albums a
        where a.id = album_id and a.created_by = (select auth.uid())
      )
    end
  );

-- Фото
create policy "Участники видят фото"
  on public.photos for select to authenticated
  using (album_id in (select private.my_album_ids()));

create policy "Участник добавляет свои фото"
  on public.photos for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and album_id in (select private.my_album_ids())
    -- Путь обязан быть вида: id альбома / id автора / имя файла
    and starts_with(storage_path, album_id::text || '/' || (select auth.uid())::text || '/')
  );

create policy "Фото удаляет автор или создатель альбома"
  on public.photos for delete to authenticated
  using (
    album_id in (select private.my_album_ids())
    and (
      uploaded_by = (select auth.uid())
      or exists (
        select 1 from public.albums a
        where a.id = album_id and a.created_by = (select auth.uid())
      )
    )
  );

-- ---------------------------------------------------------------
-- 6. Storage: закрытый бакет для самих файлов
-- ---------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'photos', 'photos', false, 20971520, -- не больше 20 МБ на фото
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
);

create policy "photos: участники видят файлы"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] in (select private.my_album_ids()::text)
  );

create policy "photos: участник загружает в свою папку"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] in (select private.my_album_ids()::text)
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

create policy "photos: файл удаляет автор или создатель альбома"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] in (select private.my_album_ids()::text)
    and (
      (storage.foldername(name))[2] = (select auth.uid())::text
      or (storage.foldername(name))[1] in (
        select a.id::text from public.albums a where a.created_by = (select auth.uid())
      )
    )
  );

commit;
