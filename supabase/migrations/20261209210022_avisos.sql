-- Etapa 1 · Avisos: plantillas de aviso, notificaciones (campanita) y app.notificar (PLAN §5.1 y §9).
-- El envío por correo llega en la Etapa 4 (Edge Function enviar-avisos); acá queda la cola.

create table public.plantillas_aviso (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid references public.organizaciones (id),   -- nulo = plantilla por defecto
  tipo text not null check (tipo ~ '^[a-z][a-z0-9_]*$'),
  asunto text not null,
  cuerpo text not null,                                          -- marcadores {{clave}}
  canales text[] not null default '{app}' check (canales <@ array['app','correo']),
  dias_antes int check (dias_antes is null or dias_antes >= 0),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique nulls not distinct (organizacion_id, tipo)
);

create table public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  usuario_id uuid not null references public.usuarios (id),
  tipo text not null,
  asunto text not null,
  texto text not null,
  destino text,                          -- ruta de la app a la que lleva el aviso
  ref_id uuid,
  leida boolean not null default false,
  leida_en timestamptz,
  canales text[] not null default '{app}',
  enviado_correo boolean not null default false,
  creado_en timestamptz not null default now()
);
create index on public.notificaciones (usuario_id, creado_en desc);
create index on public.notificaciones (usuario_id) where not leida;

alter table public.plantillas_aviso enable row level security;
alter table public.notificaciones enable row level security;

create trigger tocar before update on public.plantillas_aviso for each row execute function app.tocar_actualizado();
create trigger auditar after insert or update on public.plantillas_aviso
  for each row execute function app.auditar_config();

-- Plantillas: la plantilla por defecto la ve cualquiera; las de la organización, sus miembros.
-- Las editan quienes gestionan la comunicación con alcance de toda la organización.
create policy ver on public.plantillas_aviso for select to authenticated
  using (organizacion_id is null or app.es_miembro(organizacion_id));
create policy crear on public.plantillas_aviso for insert to authenticated
  with check (organizacion_id is not null
              and (app.puede(organizacion_id, null, 'organizacion', 'C')
                   or app.puede(organizacion_id, null, 'comunicacion', 'G')));
create policy editar on public.plantillas_aviso for update to authenticated
  using (organizacion_id is not null
         and (app.puede(organizacion_id, null, 'organizacion', 'C')
              or app.puede(organizacion_id, null, 'comunicacion', 'G')))
  with check (organizacion_id is not null
              and (app.puede(organizacion_id, null, 'organizacion', 'C')
                   or app.puede(organizacion_id, null, 'comunicacion', 'G')));

-- Notificaciones: cada persona ve solo las suyas y solo puede marcarlas como leídas.
-- Se crean únicamente con app.notificar.
create policy ver_propias on public.notificaciones for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy marcar_propias on public.notificaciones for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

revoke all on public.plantillas_aviso, public.notificaciones from anon;
revoke insert, update, delete, truncate on public.notificaciones from authenticated;
grant update (leida, leida_en) on public.notificaciones to authenticated;

-- Campanita en tiempo real (Realtime respeta RLS).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notificaciones;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------------

create function app.nombre_perfil(perfil text) returns text
language sql immutable set search_path = '' as $$
  select case perfil
    when 'admin_cuenta' then 'Admin de la cuenta' when 'direccion' then 'Dirección'
    when 'administracion' then 'Administración' when 'pm' then 'PM' when 'rrhh' then 'RRHH'
    when 'supervisor' then 'Supervisión' when 'tl' then 'Team leader' when 'calidad' then 'Calidad'
    when 'dueno_sgc' then 'Dueño del SGC' when 'auditor' then 'Auditoría' when 'agente' then 'Agente'
    when 'cliente' then 'Cliente' else perfil end
$$;

-- Reemplaza {{clave}} por datos->>clave; los marcadores sin dato quedan vacíos.
create function app.completar_plantilla(texto text, datos jsonb) returns text
language plpgsql immutable set search_path = '' as $$
declare k text; v text; r text := texto;
begin
  for k, v in select * from jsonb_each_text(coalesce(datos, '{}')) loop
    r := replace(r, '{{' || k || '}}', coalesce(v, ''));
  end loop;
  return regexp_replace(r, '\{\{[a-z0-9_]+\}\}', '', 'g');
end $$;

-- Crea una notificación desde la plantilla activa del tipo (la de la organización o, si no hay,
-- la por defecto). Devuelve el id, o null si el tipo no tiene plantilla activa.
create function app.notificar(
  usuario uuid, org uuid, tipo text, datos jsonb default '{}',
  destino text default null, ref_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p public.plantillas_aviso;
  nueva uuid;
begin
  select * into p from public.plantillas_aviso pa
   where pa.tipo = notificar.tipo and pa.activo
     and (pa.organizacion_id = org or pa.organizacion_id is null)
   order by (pa.organizacion_id is not null) desc
   limit 1;
  if not found then
    return null;
  end if;

  insert into public.notificaciones (organizacion_id, usuario_id, tipo, asunto, texto, destino, ref_id, canales)
  values (org, usuario, notificar.tipo,
          app.completar_plantilla(p.asunto, datos), app.completar_plantilla(p.cuerpo, datos),
          destino, ref_id, p.canales)
  returning id into nueva;
  return nueva;
end $$;

create function app.marcar_notificaciones_leidas() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.notificaciones set leida = true, leida_en = now()
   where usuario_id = (select auth.uid()) and not leida;
  get diagnostics n = row_count;
  return n;
end $$;

-- Aviso a la persona cuando recibe una asignación.
create function app.avisar_asignacion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.notificar(
    new.usuario_id, new.organizacion_id, 'asignacion_nueva',
    jsonb_build_object(
      'perfil', app.nombre_perfil(new.perfil),
      'organizacion', (select o.nombre from public.organizaciones o where o.id = new.organizacion_id),
      'alcance', coalesce((select s.nombre from public.servicios s where s.id = new.servicio_id),
                          'toda la organización')),
    case when new.servicio_id is null then '/' else '/servicios' end,
    new.id);
  return new;
end $$;

create trigger avisar after insert on public.asignaciones
  for each row execute function app.avisar_asignacion();

-- Alta de organización: ahora copia también catálogos y plantillas de aviso por defecto.
create or replace function app.crear_organizacion(nombre text, cuit text default null, admin_id uuid default null)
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
    from public.perfil_permisos p where p.organizacion_id is null and p.activo;

  insert into public.catalogos (organizacion_id, catalogo, valor, orden, color, icono)
  select org, c.catalogo, c.valor, c.orden, c.color, c.icono
    from public.catalogos c where c.organizacion_id is null and c.activo;

  insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes)
  select org, p.tipo, p.asunto, p.cuerpo, p.canales, p.dias_antes
    from public.plantillas_aviso p where p.organizacion_id is null and p.activo;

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

revoke execute on all functions in schema app from public;
grant execute on function app.marcar_notificaciones_leidas(), app.nombre_perfil(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Plantillas por defecto (voseo, tono cercano)
-- ---------------------------------------------------------------------------

insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales) values
  (null, 'asignacion_nueva',
   'Tenés un perfil nuevo en {{organizacion}}',
   'Desde hoy sos {{perfil}} en {{alcance}}. Entrá a AlDía para ver lo que te toca.',
   '{app,correo}');
