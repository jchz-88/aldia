-- Etapa 1 · Núcleo base: organizaciones, usuarios, servicios, equipos, asignaciones,
-- matriz de permisos, historial y registro de cambios de configuración.
-- PLAN.md §4 y §5.1 · decisiones D-007 y D-009.

create schema if not exists app;
grant usage on schema app to authenticated;

-- ---------------------------------------------------------------------------
-- Listas cerradas (D-009)
-- ---------------------------------------------------------------------------

create function app.perfiles() returns text[]
language sql immutable set search_path = '' as $$
  select array['admin_cuenta','direccion','administracion','pm','rrhh','supervisor',
               'tl','calidad','dueno_sgc','auditor','agente','cliente']
$$;

create function app.modulos() returns text[]
language sql immutable set search_path = '' as $$
  select array['organizacion','nivel1','nivel2','nivel3','acciones','calidad','mediciones',
               'personas','comunicacion','capacitacion','documentos','sgc','config_servicio']
$$;

-- Qué verbo tenido alcanza para el pedido. Cualquier verbo permite ver (V);
-- configurar (C) incluye gestionar y registrar; gestionar (G) incluye registrar (R).
-- Aprobar (A) solo se alcanza con A, para mantener separadas las funciones.
create function app.verbo_cubre(tenido char, pedido char) returns boolean
language sql immutable set search_path = '' as $$
  select case pedido
    when 'V' then true
    when 'R' then tenido in ('R','G','C')
    when 'G' then tenido in ('G','C')
    when 'A' then tenido = 'A'
    when 'C' then tenido = 'C'
    else false
  end
$$;

-- Capa de cada perfil para la delegación en cascada (PLAN §6): se asignan perfiles
-- de la misma capa o inferiores (número mayor o igual).
create function app.capa_perfil(perfil text) returns int
language sql immutable set search_path = '' as $$
  select case perfil
    when 'admin_cuenta' then 0
    when 'direccion' then 1 when 'dueno_sgc' then 1 when 'administracion' then 1 when 'auditor' then 1
    when 'pm' then 2 when 'rrhh' then 2 when 'cliente' then 2
    when 'supervisor' then 3 when 'calidad' then 3
    when 'tl' then 4
    when 'agente' then 5
  end
$$;

-- ---------------------------------------------------------------------------
-- Utilidades comunes
-- ---------------------------------------------------------------------------

create function app.tocar_actualizado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

create function app.impedir_cambios() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% es de solo agregar: no se modifica ni se borra', tg_table_name
    using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  cuit text,
  logo_url text,
  plan text not null default 'demo',
  zona_horaria text not null default 'America/Argentina/Buenos_Aires',
  activo boolean not null default true,
  creado_por uuid,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.usuarios (
  id uuid primary key references auth.users (id),
  nombre text not null default '',
  correo text not null,
  telefono text,
  avatar_url text,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Operadores de AlDía (D-007): rol de plataforma que da de alta organizaciones.
-- Se cargan con SQL por la service role; no hay pantalla ni política de escritura.
create table public.operadores_plataforma (
  usuario_id uuid primary key references public.usuarios (id),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.membresias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id),
  organizacion_id uuid not null references public.organizaciones (id),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (usuario_id, organizacion_id)
);

-- Numeración visible por organización (PREFIJO-0042). Solo la usan funciones.
create table public.contadores (
  organizacion_id uuid not null references public.organizaciones (id),
  prefijo text not null,
  ultimo int not null default 0,
  primary key (organizacion_id, prefijo)
);

create table public.servicios (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  codigo text not null,
  nombre text not null check (length(trim(nombre)) > 0),
  cliente_nombre text not null,
  cliente_area text,
  estado text not null default 'borrador' check (estado in (
    'borrador','definicion_revision','en_construccion','listo_operar',
    'en_operacion','suspendido','finalizado')),
  pm_id uuid references public.usuarios (id),
  fecha_inicio date,
  fecha_fin date,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (organizacion_id, codigo),
  unique (id, organizacion_id),
  check (fecha_fin is null or fecha_inicio is null or fecha_fin >= fecha_inicio)
);
create index on public.servicios (organizacion_id);

-- turno_id llega en la Etapa 3, cuando exista la tabla de turnos.
create table public.equipos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  nombre text not null check (length(trim(nombre)) > 0),
  lider_id uuid references public.usuarios (id),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (id, servicio_id)
);
create index on public.equipos (servicio_id);

create table public.asignaciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id),
  perfil text not null check (perfil = any (app.perfiles())),
  organizacion_id uuid not null references public.organizaciones (id),
  servicio_id uuid,
  equipo_id uuid,
  desde date not null default current_date,
  hasta date,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  foreign key (equipo_id, servicio_id) references public.equipos (id, servicio_id),
  check (equipo_id is null or servicio_id is not null),
  check (hasta is null or hasta >= desde),
  check (perfil <> 'auditor' or hasta is not null)
);
create index on public.asignaciones (usuario_id) where activo;
create index on public.asignaciones (organizacion_id);

-- Matriz de permisos. Filas con organizacion_id nulo = plantilla por defecto (PLAN §6),
-- que se copia a cada organización al crearla. Quitar un verbo = activo false.
create table public.perfil_permisos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid references public.organizaciones (id),
  perfil text not null check (perfil = any (app.perfiles())),
  modulo text not null check (modulo = any (app.modulos())),
  verbo char(1) not null check (verbo in ('C','A','G','R','V')),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique nulls not distinct (organizacion_id, perfil, modulo, verbo)
);

create table public.historial (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references public.organizaciones (id),
  servicio_id uuid,
  modulo text not null check (modulo = any (app.modulos())),
  entidad text not null,
  ref_id uuid not null,
  accion text not null,
  estado_anterior text,
  estado_nuevo text,
  detalle jsonb not null default '{}',
  usuario_id uuid references public.usuarios (id),
  fecha timestamptz not null default now()
);
create index on public.historial (entidad, ref_id);
create index on public.historial (organizacion_id, fecha desc);

create table public.config_cambios (
  id bigint generated always as identity primary key,
  organizacion_id uuid not null references public.organizaciones (id),
  tabla text not null,
  ref_id uuid not null,
  campo text not null,
  valor_anterior jsonb,
  valor_nuevo jsonb,
  usuario_id uuid references public.usuarios (id),
  fecha timestamptz not null default now()
);
create index on public.config_cambios (organizacion_id, fecha desc);

-- ---------------------------------------------------------------------------
-- RLS (activado antes de cualquier política)
-- ---------------------------------------------------------------------------

alter table public.organizaciones enable row level security;
alter table public.usuarios enable row level security;
alter table public.operadores_plataforma enable row level security;
alter table public.membresias enable row level security;
alter table public.contadores enable row level security;
alter table public.servicios enable row level security;
alter table public.equipos enable row level security;
alter table public.asignaciones enable row level security;
alter table public.perfil_permisos enable row level security;
alter table public.historial enable row level security;
alter table public.config_cambios enable row level security;

-- ---------------------------------------------------------------------------
-- Funciones auxiliares de permisos (PLAN §4.3)
-- ---------------------------------------------------------------------------

create function app.es_operador() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.operadores_plataforma o
     where o.usuario_id = (select auth.uid()) and o.activo)
$$;

create function app.es_miembro(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresias m
      join public.organizaciones o on o.id = m.organizacion_id and o.activo
     where m.usuario_id = (select auth.uid()) and m.organizacion_id = org and m.activo)
$$;

-- Asignaciones vigentes del usuario actual (activas, dentro de desde/hasta y con membresía activa).
create function app.mis_asignaciones() returns setof public.asignaciones
language sql stable security definer set search_path = '' as $$
  select a.* from public.asignaciones a
   where a.usuario_id = (select auth.uid())
     and a.activo
     and a.desde <= current_date
     and (a.hasta is null or a.hasta >= current_date)
     and exists (select 1 from public.membresias m
                  join public.organizaciones o on o.id = m.organizacion_id and o.activo
                  where m.usuario_id = a.usuario_id and m.organizacion_id = a.organizacion_id and m.activo)
$$;

-- ¿El usuario actual puede <verbo> en <modulo> dentro de la organización y el servicio?
-- servicio nulo = dato de toda la organización: para ver alcanza cualquier asignación en la
-- organización; para cualquier otro verbo hace falta una asignación de toda la organización.
create function app.puede(org uuid, servicio uuid, modulo text, verbo char) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from app.mis_asignaciones() a
      join public.perfil_permisos p
        on p.organizacion_id = a.organizacion_id and p.perfil = a.perfil and p.activo
     where a.organizacion_id = org
       and p.modulo = puede.modulo
       and app.verbo_cubre(p.verbo, puede.verbo)
       and (
         a.servicio_id is null
         or (servicio is not null and a.servicio_id = servicio)
         or (servicio is null and puede.verbo = 'V')
       ))
$$;

create function app.servicios_visibles() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.servicios s
   where exists (select 1 from app.mis_asignaciones() a
                  where a.organizacion_id = s.organizacion_id
                    and (a.servicio_id is null or a.servicio_id = s.id))
$$;

create function app.equipos_visibles(servicio uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.equipos e
   where e.servicio_id = servicio
     and exists (select 1 from app.mis_asignaciones() a
                  where a.organizacion_id = e.organizacion_id
                    and (a.servicio_id is null
                         or (a.servicio_id = e.servicio_id and (a.equipo_id is null or a.equipo_id = e.id))))
$$;

create function app.comparte_organizacion(otro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membresias yo
      join public.membresias el on el.organizacion_id = yo.organizacion_id and el.activo
     where yo.usuario_id = (select auth.uid()) and yo.activo and el.usuario_id = otro)
$$;

-- ---------------------------------------------------------------------------
-- Funciones internas (no ejecutables por los usuarios)
-- ---------------------------------------------------------------------------

create function app.siguiente_codigo(org uuid, prefijo text) returns text
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare n int;
begin
  insert into public.contadores (organizacion_id, prefijo, ultimo)
  values (siguiente_codigo.org, siguiente_codigo.prefijo, 1)
  on conflict (organizacion_id, prefijo) do update set ultimo = public.contadores.ultimo + 1
  returning ultimo into n;
  return siguiente_codigo.prefijo || '-' || lpad(n::text, 4, '0');
end $$;

create function app.registrar_historial(
  org uuid, servicio uuid, modulo text, entidad text, ref_id uuid, accion text,
  estado_anterior text default null, estado_nuevo text default null, detalle jsonb default '{}'
) returns void
language sql security definer set search_path = '' as $$
  insert into public.historial (organizacion_id, servicio_id, modulo, entidad, ref_id, accion,
                                estado_anterior, estado_nuevo, detalle, usuario_id)
  values (org, servicio, modulo, entidad, ref_id, accion, estado_anterior, estado_nuevo,
          coalesce(detalle, '{}'), (select auth.uid()))
$$;

-- Registra en config_cambios cada campo que cambia en una tabla de configuración.
-- Un alta queda como una sola fila (campo 'alta') con el registro completo.
-- Las funciones que copian configuración en bloque (alta de organización) marcan
-- app.sin_auditoria = 'on' y registran el hecho en historial.
create function app.auditar_config() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  viejo jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  nuevo jsonb := to_jsonb(new);
  org uuid := coalesce((nuevo ->> 'organizacion_id')::uuid,
                       case when tg_table_name = 'organizaciones' then (nuevo ->> 'id')::uuid end);
  k text;
begin
  if org is null then return new; end if;  -- plantilla global: no se audita
  if coalesce(current_setting('app.sin_auditoria', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    insert into public.config_cambios (organizacion_id, tabla, ref_id, campo,
                                       valor_anterior, valor_nuevo, usuario_id)
    values (org, tg_table_name, (nuevo ->> 'id')::uuid, 'alta', null, nuevo, (select auth.uid()));
    return new;
  end if;
  for k in select jsonb_object_keys(nuevo) loop
    continue when k in ('actualizado_en', 'creado_en');
    if viejo -> k is distinct from nuevo -> k then
      insert into public.config_cambios (organizacion_id, tabla, ref_id, campo,
                                         valor_anterior, valor_nuevo, usuario_id)
      values (org, tg_table_name, (nuevo ->> 'id')::uuid, k, viejo -> k, nuevo -> k, (select auth.uid()));
    end if;
  end loop;
  return new;
end $$;

-- El estado de una entidad solo cambia dentro de una función de transición, que marca
-- la transacción con app.en_transicion = 'on'. Un alta directa nace en el estado inicial.
create function app.proteger_estado() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' and new.estado is distinct from tg_argv[0] then
    raise exception 'Un registro nuevo de % nace en estado %', tg_table_name, tg_argv[0]
      using errcode = 'P0001';
  elsif tg_op = 'UPDATE' and new.estado is distinct from old.estado then
    raise exception 'El estado de % cambia solo con su función de transición', tg_table_name
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create function app.asignar_codigo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.codigo is null or new.codigo = '' then
    new.codigo := app.siguiente_codigo(new.organizacion_id, tg_argv[0]);
  end if;
  return new;
end $$;

create function app.completar_creado_por() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.creado_por := coalesce(new.creado_por, (select auth.uid()));
  return new;
end $$;

-- Perfil en public.usuarios para cada alta en auth.users.
create function app.crear_perfil_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usuarios (id, correo, nombre)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'nombre', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create function app.sincronizar_correo_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.usuarios set correo = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger crear_perfil_usuario after insert on auth.users
  for each row execute function app.crear_perfil_usuario();
create trigger sincronizar_correo_usuario after update of email on auth.users
  for each row execute function app.sincronizar_correo_usuario();

create trigger tocar before update on public.organizaciones for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.usuarios for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.membresias for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.servicios for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.equipos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.asignaciones for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.perfil_permisos for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.servicios for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.equipos for each row execute function app.completar_creado_por();

create trigger codigo before insert on public.servicios for each row execute function app.asignar_codigo('SRV');
create trigger estado before insert or update on public.servicios
  for each row execute function app.proteger_estado('borrador');

create trigger solo_agregar before update or delete on public.historial
  for each row execute function app.impedir_cambios();
create trigger solo_agregar before update or delete on public.config_cambios
  for each row execute function app.impedir_cambios();

create trigger auditar after insert or update on public.organizaciones
  for each row execute function app.auditar_config();
create trigger auditar after insert or update on public.perfil_permisos
  for each row execute function app.auditar_config();

-- Historial de altas y cambios de servicios y equipos (los cambios de estado los registra
-- la función de transición de la Etapa 2).
create function app.historial_alta_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new);
  v jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
begin
  perform app.registrar_historial(
    (n ->> 'organizacion_id')::uuid,
    coalesce((n ->> 'servicio_id')::uuid, case when tg_table_name = 'servicios' then (n ->> 'id')::uuid end),
    tg_argv[0], tg_table_name, (n ->> 'id')::uuid,
    case when tg_op = 'INSERT' then 'alta'
         when (v ->> 'activo')::boolean and not (n ->> 'activo')::boolean then 'baja'
         when not (v ->> 'activo')::boolean and (n ->> 'activo')::boolean then 'reactivacion'
         else 'edicion' end);
  return new;
end $$;

create trigger historial after insert or update on public.servicios
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial after insert or update on public.equipos
  for each row execute function app.historial_alta_cambio('nivel2');

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

-- organizaciones: se ven si sos miembro u operador; las edita el Admin cuenta.
-- El alta es solo con app.crear_organizacion.
create policy ver on public.organizaciones for select to authenticated
  using (app.es_miembro(id) or app.es_operador());
create policy editar on public.organizaciones for update to authenticated
  using (app.puede(id, null, 'organizacion', 'C'))
  with check (app.puede(id, null, 'organizacion', 'C'));

-- usuarios: te ves a vos y a quienes comparten organización con vos; editás solo lo tuyo.
create policy ver on public.usuarios for select to authenticated
  using (id = (select auth.uid()) or app.comparte_organizacion(id) or app.es_operador());
create policy editar_propio on public.usuarios for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy ver_propio on public.operadores_plataforma for select to authenticated
  using (usuario_id = (select auth.uid()));

-- membresias: las propias, o las de la organización si tenés permiso de verla.
-- Altas y bajas por funciones (invitaciones y asignaciones).
create policy ver on public.membresias for select to authenticated
  using (usuario_id = (select auth.uid()) or app.puede(organizacion_id, null, 'organizacion', 'V'));

-- contadores: sin políticas; solo los usa app.siguiente_codigo.

-- servicios: se ven si una asignación los alcanza. Los crean y editan el Admin cuenta
-- o Dirección (toda la organización); la configuración también la edita quien tenga C.
create policy ver on public.servicios for select to authenticated
  using (id in (select app.servicios_visibles()));
create policy crear on public.servicios for insert to authenticated
  with check (app.puede(organizacion_id, null, 'organizacion', 'C')
              or app.puede(organizacion_id, null, 'nivel1', 'A'));
create policy editar on public.servicios for update to authenticated
  using (app.puede(organizacion_id, null, 'organizacion', 'C')
         or app.puede(organizacion_id, null, 'nivel1', 'A')
         or app.puede(organizacion_id, id, 'config_servicio', 'C'))
  with check (app.puede(organizacion_id, null, 'organizacion', 'C')
              or app.puede(organizacion_id, null, 'nivel1', 'A')
              or app.puede(organizacion_id, id, 'config_servicio', 'C'));

-- equipos: se ven con el servicio; los gestiona quien gestiona el nivel 2 del servicio.
create policy ver on public.equipos for select to authenticated
  using (servicio_id in (select app.servicios_visibles()));
create policy crear on public.equipos for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));
create policy editar on public.equipos for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

-- asignaciones: las propias, las de la organización si podés verla, o las de un servicio
-- cuyo nivel 3 gestionás. Altas y bajas solo con app.asignar y app.revocar_asignacion.
create policy ver on public.asignaciones for select to authenticated
  using (usuario_id = (select auth.uid())
         or app.puede(organizacion_id, null, 'organizacion', 'V')
         or (servicio_id is not null and app.puede(organizacion_id, servicio_id, 'nivel3', 'G')));

-- perfil_permisos: la plantilla la ve cualquiera autenticado; la de la organización, sus
-- miembros. La edita el Admin cuenta (sin borrar: activo false).
create policy ver on public.perfil_permisos for select to authenticated
  using (organizacion_id is null or app.es_miembro(organizacion_id));
create policy crear on public.perfil_permisos for insert to authenticated
  with check (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'));
create policy editar on public.perfil_permisos for update to authenticated
  using (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'))
  with check (organizacion_id is not null and app.puede(organizacion_id, null, 'organizacion', 'C'));

-- historial: se lee con permiso de ver el módulo; se escribe solo desde funciones.
create policy ver on public.historial for select to authenticated
  using (app.puede(organizacion_id, servicio_id, modulo, 'V'));

create policy ver on public.config_cambios for select to authenticated
  using (app.puede(organizacion_id, null, 'organizacion', 'V'));

-- ---------------------------------------------------------------------------
-- Funciones públicas de negocio
-- ---------------------------------------------------------------------------

-- Alta de organización por un operador de AlDía (D-007). Copia la plantilla de permisos
-- y, si se indica, deja al primer Admin cuenta con membresía y asignación.
create function app.crear_organizacion(nombre text, cuit text default null, admin_id uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare org uuid;
begin
  if not app.es_operador() then
    raise exception 'Solo un operador de AlDía puede crear organizaciones' using errcode = '42501';
  end if;

  perform set_config('app.sin_auditoria', 'on', true);

  insert into public.organizaciones (nombre, cuit, creado_por)
  values (crear_organizacion.nombre, crear_organizacion.cuit, (select auth.uid()))
  returning id into org;

  insert into public.perfil_permisos (organizacion_id, perfil, modulo, verbo)
  select org, p.perfil, p.modulo, p.verbo
    from public.perfil_permisos p
   where p.organizacion_id is null and p.activo;

  perform set_config('app.sin_auditoria', '', true);

  if admin_id is not null then
    insert into public.membresias (usuario_id, organizacion_id, creado_por)
    values (admin_id, org, (select auth.uid()));
    insert into public.asignaciones (usuario_id, perfil, organizacion_id, creado_por)
    values (admin_id, 'admin_cuenta', org, (select auth.uid()));
  end if;

  perform app.registrar_historial(org, null, 'organizacion', 'organizaciones', org, 'alta',
                                  null, null, jsonb_build_object('admin_id', admin_id));
  return org;
end $$;

-- Asigna un perfil con alcance (PLAN §4.2 y delegación en cascada de §6).
-- Quien asigna necesita una asignación vigente que cubra el alcance pedido, con un perfil
-- de la misma capa o superior; el Admin cuenta (C en organización) asigna cualquier perfil.
create function app.asignar(
  usuario uuid, perfil text, org uuid,
  servicio uuid default null, equipo uuid default null,
  desde date default current_date, hasta date default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  nueva uuid;
  yo uuid := (select auth.uid());
begin
  if not (asignar.perfil = any (app.perfiles())) then
    raise exception 'Perfil desconocido: %', asignar.perfil using errcode = '22023';
  end if;

  if not (
    app.puede(org, null, 'organizacion', 'C')
    or exists (
      select 1 from app.mis_asignaciones() a
       where a.organizacion_id = org
         and app.capa_perfil(a.perfil) <= app.capa_perfil(asignar.perfil)
         and a.perfil not in ('agente', 'cliente', 'auditor', 'administracion')
         and (a.servicio_id is null or a.servicio_id = servicio)
         and (a.equipo_id is null or a.equipo_id = equipo))
  ) then
    raise exception 'No podés asignar el perfil % en ese alcance', asignar.perfil using errcode = '42501';
  end if;

  if not exists (select 1 from public.membresias m
                  where m.usuario_id = usuario and m.organizacion_id = org and m.activo) then
    raise exception 'La persona no es miembro activo de la organización' using errcode = '42501';
  end if;

  insert into public.asignaciones (usuario_id, perfil, organizacion_id, servicio_id, equipo_id,
                                   desde, hasta, creado_por)
  values (usuario, asignar.perfil, org, servicio, equipo, asignar.desde, asignar.hasta, yo)
  returning id into nueva;

  perform app.registrar_historial(org, servicio, 'organizacion', 'asignaciones', nueva, 'alta',
    null, null, jsonb_build_object('usuario_id', usuario, 'perfil', asignar.perfil,
                                   'equipo_id', equipo, 'desde', asignar.desde, 'hasta', asignar.hasta));
  return nueva;
end $$;

create function app.revocar_asignacion(asignacion uuid, motivo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.asignaciones;
begin
  select * into a from public.asignaciones where id = asignacion and activo;
  if not found then
    raise exception 'La asignación no existe o ya está dada de baja' using errcode = 'P0002';
  end if;

  if not (
    app.puede(a.organizacion_id, null, 'organizacion', 'C')
    or exists (
      select 1 from app.mis_asignaciones() m
       where m.organizacion_id = a.organizacion_id
         and app.capa_perfil(m.perfil) <= app.capa_perfil(a.perfil)
         and m.perfil not in ('agente', 'cliente', 'auditor', 'administracion')
         and (m.servicio_id is null or m.servicio_id = a.servicio_id)
         and (m.equipo_id is null or m.equipo_id = a.equipo_id))
  ) then
    raise exception 'No podés dar de baja esta asignación' using errcode = '42501';
  end if;

  update public.asignaciones
     set activo = false, hasta = least(coalesce(hasta, current_date), current_date)
   where id = asignacion;

  perform app.registrar_historial(a.organizacion_id, a.servicio_id, 'organizacion', 'asignaciones',
    asignacion, 'baja', null, null, jsonb_build_object('motivo', motivo));
end $$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema app from public;
grant execute on function
  app.perfiles(), app.modulos(), app.verbo_cubre(char, char), app.capa_perfil(text),
  app.es_operador(), app.es_miembro(uuid), app.mis_asignaciones(),
  app.puede(uuid, uuid, text, char), app.servicios_visibles(), app.equipos_visibles(uuid),
  app.comparte_organizacion(uuid),
  app.crear_organizacion(text, text, uuid),
  app.asignar(uuid, text, uuid, uuid, uuid, date, date),
  app.revocar_asignacion(uuid, text)
to authenticated;

-- Las tablas de solo agregar y los contadores no se tocan desde la API.
revoke insert, update, delete, truncate on public.historial, public.config_cambios,
  public.contadores, public.operadores_plataforma from anon, authenticated;
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- Plantilla de permisos por defecto (PLAN §6). Los matices entre paréntesis del plan
-- («lo propio», «su equipo») se resuelven con el alcance de la asignación o en la
-- política de cada módulo.
-- ---------------------------------------------------------------------------

insert into public.perfil_permisos (organizacion_id, perfil, modulo, verbo)
select null, v.perfil, v.modulo, v.verbo
from (values
  ('organizacion','admin_cuenta','C'),('organizacion','direccion','V'),('organizacion','pm','V'),('organizacion','rrhh','G'),

  ('nivel1','admin_cuenta','V'),('nivel1','direccion','A'),('nivel1','administracion','G'),('nivel1','pm','V'),
  ('nivel1','rrhh','V'),('nivel1','supervisor','V'),('nivel1','calidad','V'),('nivel1','dueno_sgc','V'),
  ('nivel1','auditor','V'),('nivel1','cliente','V'),

  ('nivel2','admin_cuenta','V'),('nivel2','direccion','A'),('nivel2','pm','G'),('nivel2','rrhh','G'),
  ('nivel2','supervisor','V'),('nivel2','tl','V'),('nivel2','calidad','V'),('nivel2','dueno_sgc','V'),
  ('nivel2','auditor','V'),

  ('nivel3','admin_cuenta','V'),('nivel3','direccion','V'),('nivel3','pm','G'),('nivel3','rrhh','G'),
  ('nivel3','supervisor','G'),('nivel3','tl','V'),('nivel3','calidad','V'),('nivel3','dueno_sgc','V'),
  ('nivel3','auditor','V'),('nivel3','agente','V'),

  ('acciones','admin_cuenta','V'),('acciones','direccion','V'),('acciones','pm','G'),('acciones','supervisor','G'),
  ('acciones','tl','G'),('acciones','calidad','A'),('acciones','dueno_sgc','V'),('acciones','auditor','V'),
  ('acciones','agente','R'),

  ('calidad','admin_cuenta','V'),('calidad','direccion','V'),('calidad','pm','V'),('calidad','supervisor','G'),
  ('calidad','tl','G'),('calidad','calidad','C'),('calidad','calidad','G'),('calidad','dueno_sgc','V'),
  ('calidad','auditor','V'),('calidad','agente','V'),

  ('mediciones','admin_cuenta','V'),('mediciones','direccion','V'),('mediciones','pm','G'),('mediciones','supervisor','G'),
  ('mediciones','tl','V'),('mediciones','calidad','G'),('mediciones','dueno_sgc','V'),('mediciones','auditor','V'),
  ('mediciones','cliente','V'),

  ('personas','direccion','V'),('personas','pm','V'),('personas','rrhh','V'),('personas','supervisor','G'),
  ('personas','tl','G'),('personas','calidad','V'),('personas','agente','V'),

  ('comunicacion','admin_cuenta','V'),('comunicacion','direccion','G'),('comunicacion','pm','G'),('comunicacion','rrhh','G'),
  ('comunicacion','supervisor','G'),('comunicacion','tl','R'),('comunicacion','calidad','G'),('comunicacion','dueno_sgc','V'),
  ('comunicacion','agente','V'),

  ('capacitacion','admin_cuenta','V'),('capacitacion','direccion','V'),('capacitacion','pm','V'),('capacitacion','rrhh','G'),
  ('capacitacion','supervisor','G'),('capacitacion','tl','V'),('capacitacion','calidad','G'),('capacitacion','dueno_sgc','V'),
  ('capacitacion','agente','V'),

  ('documentos','admin_cuenta','V'),('documentos','direccion','V'),('documentos','administracion','V'),('documentos','pm','G'),
  ('documentos','rrhh','V'),('documentos','supervisor','V'),('documentos','tl','V'),('documentos','calidad','A'),
  ('documentos','dueno_sgc','C'),('documentos','auditor','V'),('documentos','agente','V'),('documentos','cliente','V'),

  ('sgc','admin_cuenta','V'),('sgc','direccion','V'),('sgc','pm','V'),('sgc','supervisor','V'),
  ('sgc','tl','V'),('sgc','calidad','V'),('sgc','dueno_sgc','C'),('sgc','auditor','V'),

  ('config_servicio','direccion','V'),('config_servicio','pm','C'),('config_servicio','dueno_sgc','C')
) as v(modulo, perfil, verbo);
