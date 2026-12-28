-- PartyAlbum: новые фото появляются в ленте сами (Supabase Realtime).
-- Выполнить после schema.sql: Supabase → SQL Editor → New query → Run.
-- Правила доступа действуют и здесь: о новом фото узнают только участники альбома.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'photos'
  ) then
    alter publication supabase_realtime add table public.photos;
  end if;
end;
$$;
