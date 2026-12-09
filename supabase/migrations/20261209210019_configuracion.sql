-- Etapa 1 · Configuración de la organización: catálogos, parámetros y feriados (PLAN §5.1).
-- Todo se edita desde la app (pantalla /org/configuracion) y queda en config_cambios.

-- ---------------------------------------------------------------------------
-- Catálogos: valores editables por organización. Las filas con organizacion_id nulo son la
-- plantilla que se copia a cada organización nueva. Una migración que agregue valores a la
-- plantilla también los copia a las organizaciones existentes.
-- ---------------------------------------------------------------------------

create table public.catalogos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid references public.organizaciones (id),
  catalogo text not null check (catalogo ~ '^[a-z][a-z0-9_]*$'),
  valor text not null check (length(trim(valor)) > 0),
  orden int not null default 0,
  color text check (color is null or color in ('verde','ambar','rojo','azul','violeta','gris')),
  icono text,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique nulls not distinct (organizacion_id, catalogo, valor)
);
create index on public.catalogos (organizacion_id, catalogo, orden);

-- ---------------------------------------------------------------------------
-- Parámetros: valor del servicio, si no el de la organización, si no el global (ambos nulos).
-- ---------------------------------------------------------------------------

create table public.parametros (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid references public.organizaciones (id),
  servicio_id uuid,
  clave text not null check (clave ~ '^[a-z][a-z0-9_]*$'),
  valor_num numeric,
  valor_texto text,
  descripcion text,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  check (servicio_id is null or organizacion_id is not null),
  check (valor_num is not null or valor_texto is not null),
  unique nulls not distinct (organizacion_id, servicio_id, clave)
);

create table public.feriados (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  fecha date not null,
  nombre text not null check (length(trim(nombre)) > 0),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (organizacion_id, fecha)
);

alter table public.catalogos enable row level security;
alter table public.parametros enable row level security;
alter table public.feriados enable row level security;

create trigger tocar before update on public.catalogos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.parametros for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.feriados for each row execute function app.tocar_actualizado();
create trigger creado_por before insert on public.catalogos for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.parametros for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.feriados for each row execute function app.completar_creado_por();
create trigger auditar after insert or update on public.catalogos for each row execute function app.auditar_config();
create trigger auditar after insert or update on public.parametros for each row execute function app.auditar_config();
create trigger auditar after insert or update on public.feriados for each row execute function app.auditar_config();

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

create policy ver on public.catalogos for select to authenticated
  using (organizacion_id is null or app.es_miembro(organizacion_id));
create policy crear on public.catalogos for insert to authenticated
  with check (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'));
create policy editar on public.catalogos for update to authenticated
  using (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'))
  with check (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'));

-- Parámetros: los globales los ve cualquiera; los de la organización, sus miembros; los de un
-- servicio, quien ve el servicio. Los de la organización los edita el Admin cuenta; los de un
-- servicio, quien configura el servicio.
create policy ver on public.parametros for select to authenticated
  using (organizacion_id is null
         or (servicio_id is null and app.es_miembro(organizacion_id))
         or servicio_id in (select app.servicios_visibles()));
create policy crear on public.parametros for insert to authenticated
  with check (organizacion_id is not null and (
    (servicio_id is null and app.puede(organizacion_id, null, 'organizacion', 'C'))
    or (servicio_id is not null and app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'))));
create policy editar on public.parametros for update to authenticated
  using (organizacion_id is not null and (
    (servicio_id is null and app.puede(organizacion_id, null, 'organizacion', 'C'))
    or (servicio_id is not null and app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'))))
  with check (organizacion_id is not null and (
    (servicio_id is null and app.puede(organizacion_id, null, 'organizacion', 'C'))
    or (servicio_id is not null and app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'))));

create policy ver on public.feriados for select to authenticated
  using (app.es_miembro(organizacion_id));
create policy crear on public.feriados for insert to authenticated
  with check (app.puede(organizacion_id, null, 'organizacion', 'C'));
create policy editar on public.feriados for update to authenticated
  using (app.puede(organizacion_id, null, 'organizacion', 'C'))
  with check (app.puede(organizacion_id, null, 'organizacion', 'C'));

revoke all on public.catalogos, public.parametros, public.feriados from anon;

-- ---------------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------------

-- Parámetro efectivo: servicio → organización → global. Se usa desde funciones y la app.
create function app.parametro_num(org uuid, servicio uuid, clave text) returns numeric
language sql stable security definer set search_path = '' as $$
  select p.valor_num from public.parametros p
   where p.clave = parametro_num.clave and p.activo
     and ((p.organizacion_id = org and p.servicio_id = servicio)
          or (p.organizacion_id = org and p.servicio_id is null)
          or (p.organizacion_id is null))
   order by (p.servicio_id is not null) desc, (p.organizacion_id is not null) desc
   limit 1
$$;

create function app.parametro_texto(org uuid, servicio uuid, clave text) returns text
language sql stable security definer set search_path = '' as $$
  select p.valor_texto from public.parametros p
   where p.clave = parametro_texto.clave and p.activo
     and ((p.organizacion_id = org and p.servicio_id = servicio)
          or (p.organizacion_id = org and p.servicio_id is null)
          or (p.organizacion_id is null))
   order by (p.servicio_id is not null) desc, (p.organizacion_id is not null) desc
   limit 1
$$;

-- Día hábil: de lunes a viernes y sin feriado activo de la organización.
create function app.es_dia_habil(org uuid, fecha date) returns boolean
language sql stable security definer set search_path = '' as $$
  select extract(isodow from fecha) < 6
     and not exists (select 1 from public.feriados f
                      where f.organizacion_id = org and f.fecha = es_dia_habil.fecha and f.activo)
$$;

revoke execute on all functions in schema app from public;
grant execute on function
  app.parametro_num(uuid, uuid, text), app.parametro_texto(uuid, uuid, text),
  app.es_dia_habil(uuid, date)
to authenticated;

-- ---------------------------------------------------------------------------
-- Parámetros globales por defecto
-- ---------------------------------------------------------------------------

insert into public.parametros (organizacion_id, servicio_id, clave, valor_num, descripcion) values
  (null, null, 'max_rondas_accion', 3, 'Reaperturas de una acción antes de avisar al Dueño del SGC'),
  (null, null, 'dia_corte', 0, 'Día de corte del período de medición (0 = mes calendario)'),
  (null, null, 'dias_aviso_vencimiento', 7, 'Días de anticipación de los avisos de vencimiento');
