-- Etapa 1 · Adjuntos de cualquier entidad (PLAN §5.1) en un bucket privado de Storage.
-- Ruta: <organizacion_id>/<entidad>/<ref_id>/<archivo>. Primero se registra la fila en
-- adjuntos (con la ruta) y después se sube el archivo: Storage solo acepta la subida si existe
-- esa fila a nombre de quien sube, y solo deja leer a quien ve la fila.

create table public.adjuntos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  servicio_id uuid,
  modulo text not null check (modulo = any (app.modulos())),
  entidad text not null check (entidad ~ '^[a-z][a-z0-9_]*$'),
  ref_id uuid not null,
  ruta_storage text not null unique,
  nombre text not null check (length(trim(nombre)) > 0),
  tamano bigint check (tamano is null or tamano >= 0),
  tipo_mime text,
  subido_por uuid references public.usuarios (id) default auth.uid(),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  check (ruta_storage like organizacion_id::text || '/' || entidad || '/' || ref_id::text || '/%')
);
create index on public.adjuntos (entidad, ref_id) where activo;

alter table public.adjuntos enable row level security;

-- Se ven con permiso de ver el módulo; los suben quienes registran en el módulo; la baja
-- lógica la hace quien lo subió o quien gestiona el módulo.
create policy ver on public.adjuntos for select to authenticated
  using (app.puede(organizacion_id, servicio_id, modulo, 'V'));
create policy crear on public.adjuntos for insert to authenticated
  with check (subido_por = (select auth.uid()) and app.puede(organizacion_id, servicio_id, modulo, 'R'));
create policy baja on public.adjuntos for update to authenticated
  using (subido_por = (select auth.uid()) or app.puede(organizacion_id, servicio_id, modulo, 'G'))
  with check (subido_por = (select auth.uid()) or app.puede(organizacion_id, servicio_id, modulo, 'G'));

revoke all on public.adjuntos from anon;
revoke update on public.adjuntos from authenticated;
grant update (activo) on public.adjuntos to authenticated;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('adjuntos', 'adjuntos', false, 20 * 1024 * 1024)
on conflict (id) do nothing;

create policy adjuntos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'adjuntos' and exists (
    select 1 from public.adjuntos a
     where a.ruta_storage = name and a.subido_por = (select auth.uid()) and a.activo));

create policy adjuntos_leer on storage.objects for select to authenticated
  using (bucket_id = 'adjuntos' and exists (
    select 1 from public.adjuntos a where a.ruta_storage = name and a.activo));
