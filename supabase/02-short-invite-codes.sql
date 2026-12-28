-- PartyAlbum: код альбома из 6 символов вместо 8.
-- Выполнить после schema.sql: Supabase → SQL Editor → New query → Run.

begin;

-- Без похожих символов: нет O и 0, I, L и 1, S и 5, B и 8, Z и 2, G и 6.
create or replace function private.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr(
      'ACDEFGHJKMNPQRTUVWXY3479',
      -- Два случайных байта на символ, чтобы все символы выпадали одинаково часто.
      (get_byte(r.bytes, i) * 256 + get_byte(r.bytes, i + 1)) % 24 + 1,
      1
    ), ''
  )
  from (
    select uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()) as bytes
  ) r,
  unnest(array[0, 2, 4, 10, 12, 14]) as i;
$$;

-- У уже созданных альбомов тоже меняем длинные коды на короткие.
update public.albums
set invite_code = private.new_invite_code()
where char_length(invite_code) <> 6;

commit;
