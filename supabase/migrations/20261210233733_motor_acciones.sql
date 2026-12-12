-- Etapa 4 · Motor de acciones y eventos (PLAN §5.6, §7.2, §7.3 y §9).
--   · eventos: registro único de eventos de calidad. Registrado → Clasificado → Con acción ·
--     Cerrado sin acción (motivo) · Descartado (motivo). Gravedad en cuatro claves fijas;
--     alta y crítica exigen acción (D-033).
--   · acciones: motor único. Abierta → En análisis → En ejecución → En verificación →
--     Cerrada; no eficaz = vuelve a análisis con ronda + 1; Cancelada con motivo. Vencida se
--     calcula. Verifica quien tiene A en acciones y nunca el responsable de la acción ni de sus
--     tareas (D-032). Con ronda > max_rondas_accion (parámetro de la Etapa 1), aviso al Dueño del SGC.
--   · tareas: plan de cada acción. Pendiente → En curso → Hecha (vencida se calcula).
-- «Lo propio» (agente, cliente): ve los eventos que reportó, las acciones de las que es
-- responsable y las acciones donde tiene tareas.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  tipo_evento text not null check (length(trim(tipo_evento)) > 0),   -- catálogo tipo_evento
  descripcion text not null check (length(trim(descripcion)) > 0),
  fecha_ocurrencia timestamptz not null default now(),
  ticket text,
  contencion text,
  reportado_por uuid references public.usuarios (id) default auth.uid(),
  clasificacion text,                                                -- catálogo clasificacion_evento
  gravedad text check (gravedad in ('baja', 'media', 'alta', 'critica')),
  requiere_accion boolean,
  accion_id uuid,
  motivo_cierre text,
  clasificado_por uuid references public.usuarios (id),
  clasificado_en timestamptz,
  estado text not null default 'registrado' check (estado in (
    'registrado', 'clasificado', 'con_accion', 'cerrado_sin_accion', 'descartado')),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (organizacion_id, codigo),
  unique (id, organizacion_id)
);
create index on public.eventos (servicio_id, estado) where activo;

create table public.acciones (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  titulo text not null check (length(trim(titulo)) > 0),
  tipo_accion text not null default 'correctiva' check (tipo_accion in ('correctiva', 'preventiva', 'mejora')),
  origen text not null default 'otro' check (origen in (
    'evento', 'auditoria_interaccion', 'medicion', 'devolucion', 'queja', 'documento',
    'auditoria', 'migracion', 'otro')),
  origen_id uuid,
  descripcion text not null check (length(trim(descripcion)) > 0),
  contencion text,
  responsable_id uuid references public.usuarios (id),
  metodo_analisis text check (metodo_analisis in ('cinco_porques', 'ishikawa', 'libre')),
  analisis jsonb not null default '{}',
  causa_raiz text,
  fecha_plan date,                    -- fecha límite de la ejecución
  metodo_verificacion text,
  fecha_verificacion date,            -- cuándo se verifica la eficacia (planificada)
  eficaz boolean,
  verificador_id uuid references public.usuarios (id),
  verificado_en timestamptz,
  ronda int not null default 1 check (ronda >= 1),
  motivo_cancelacion text,
  cerrada_en timestamptz,
  pdf_adjunto_id uuid references public.adjuntos (id),
  estado text not null default 'abierta' check (estado in (
    'abierta', 'en_analisis', 'en_ejecucion', 'en_verificacion', 'cerrada', 'cancelada')),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (organizacion_id, codigo),
  unique (id, organizacion_id),
  check (origen = 'otro' or origen_id is not null or origen in ('queja', 'migracion', 'auditoria'))
);
create index on public.acciones (servicio_id, estado) where activo;
create index on public.acciones (responsable_id) where activo;

alter table public.eventos
  add foreign key (accion_id, organizacion_id) references public.acciones (id, organizacion_id);

create table public.tareas (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  accion_id uuid not null,
  titulo text not null check (length(trim(titulo)) > 0),
  descripcion text,
  responsable_id uuid references public.usuarios (id),
  fecha_limite date,
  avance int not null default 0 check (avance between 0 and 100),
  fecha_hecha date,
  ronda int not null default 1,       -- ronda de la acción en la que se planificó
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecha')),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (accion_id, organizacion_id) references public.acciones (id, organizacion_id),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id)
);
create index on public.tareas (accion_id) where activo;
create index on public.tareas (responsable_id) where activo;

alter table public.eventos enable row level security;
alter table public.acciones enable row level security;
alter table public.tareas enable row level security;

-- ---------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------

-- ¿Veo todo el módulo acciones del servicio (sin «lo propio»)?
create function app.ve_acciones(org uuid, servicio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from app.mis_asignaciones() a
      join public.perfil_permisos p
        on p.organizacion_id = a.organizacion_id and p.perfil = a.perfil and p.activo
     where a.organizacion_id = org
       and p.modulo = 'acciones'
       and a.perfil <> all (app.perfiles_lo_propio())
       and (a.servicio_id is null or a.servicio_id = servicio))
$$;

-- ¿Tengo tareas (activas) en la acción?
create function app.tengo_tarea_en(accion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tareas t
                  where t.accion_id = accion and t.activo and t.responsable_id = (select auth.uid()))
$$;

-- ¿Veo esta acción? Todo el módulo, o lo propio: responsable, con tareas o evento reportado.
create function app.ve_accion(org uuid, servicio uuid, accion uuid, responsable uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.puede(org, servicio, 'acciones', 'V')
     and (app.ve_acciones(org, servicio)
          or responsable = (select auth.uid())
          or app.tengo_tarea_en(accion)
          or exists (select 1 from public.eventos e
                      where e.accion_id = accion and e.reportado_por = (select auth.uid())))
$$;

-- ¿Puedo llevar adelante la acción (análisis, plan, ejecución)? Su responsable o quien gestiona.
create function app.lleva_accion(org uuid, servicio uuid, responsable uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.puede(org, servicio, 'acciones', 'G')
      or (responsable = (select auth.uid()) and app.puede(org, servicio, 'acciones', 'V'))
$$;

-- ¿Acciones y eventos del servicio se pueden registrar? Devuelve el motivo si no.
create function app.motivo_acciones_bloqueado(servicio uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when s.estado = 'finalizado' then 'El servicio está finalizado' end
    from public.servicios s where s.id = servicio
$$;

create function app.nombre_estado_accion(estado text) returns text
language sql immutable set search_path = '' as $$
  select case estado
    when 'abierta' then 'Abierta' when 'en_analisis' then 'En análisis'
    when 'en_ejecucion' then 'En ejecución' when 'en_verificacion' then 'En verificación'
    when 'cerrada' then 'Cerrada' when 'cancelada' then 'Cancelada' else estado end
$$;

create function app.nombre_usuario(usuario uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(u.nombre, ''), u.correo) from public.usuarios u where u.id = usuario
$$;

-- Quienes gestionan acciones en el servicio (G), para los avisos de eventos nuevos.
create function app.gestores_acciones(org uuid, servicio uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct a.usuario_id
    from public.asignaciones a
    join public.perfil_permisos p
      on p.organizacion_id = a.organizacion_id and p.perfil = a.perfil and p.activo
    join public.membresias m
      on m.usuario_id = a.usuario_id and m.organizacion_id = a.organizacion_id and m.activo
   where a.organizacion_id = org and a.activo
     and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
     and (a.servicio_id is null or a.servicio_id = servicio)
     and p.modulo = 'acciones' and p.verbo in ('G', 'C')
$$;

-- Personas con un perfil vigente en el servicio (o en toda la organización).
create function app.con_perfil(org uuid, servicio uuid, perfil text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct a.usuario_id from public.asignaciones a
    join public.membresias m
      on m.usuario_id = a.usuario_id and m.organizacion_id = a.organizacion_id and m.activo
   where a.organizacion_id = org and a.perfil = con_perfil.perfil and a.activo
     and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
     and (a.servicio_id is null or a.servicio_id = servicio)
$$;

-- ¿La persona puede verificar esta acción? A en acciones y sin ser responsable de ella ni de
-- ninguna de sus tareas (D-032).
create function app.puede_verificar(accion uuid, usuario uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.acciones ac
     where ac.id = accion
       and app.puede(ac.organizacion_id, ac.servicio_id, 'acciones', 'A')
       and coalesce(usuario, (select auth.uid())) = (select auth.uid())
       and ac.responsable_id is distinct from (select auth.uid())
       and not exists (select 1 from public.tareas t
                        where t.accion_id = ac.id and t.activo
                          and t.responsable_id = (select auth.uid())))
$$;

-- Checklist para pasar a ejecución y a verificación, para la pantalla y la función.
create function app.checklist_accion(accion uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case ac.estado
    when 'en_analisis' then jsonb_build_array(
      jsonb_build_object('clave', 'metodo', 'ok', ac.metodo_analisis is not null,
                         'detalle', 'Elegí un método de análisis'),
      jsonb_build_object('clave', 'causa', 'ok', length(trim(coalesce(ac.causa_raiz, ''))) > 0,
                         'detalle', 'Escribí la causa raíz'),
      jsonb_build_object('clave', 'tareas', 'ok', t.de_la_ronda > 0,
                         'detalle', case when ac.ronda > 1 then 'Cargá al menos una tarea nueva para esta ronda'
                                         else 'Cargá al menos una tarea del plan' end),
      jsonb_build_object('clave', 'tareas_responsable', 'ok', t.sin_responsable = 0,
                         'detalle', 'Cada tarea necesita responsable y fecha límite'),
      jsonb_build_object('clave', 'fecha_plan', 'ok', ac.fecha_plan is not null,
                         'detalle', 'Poné la fecha límite del plan'),
      jsonb_build_object('clave', 'verificacion', 'ok',
                         length(trim(coalesce(ac.metodo_verificacion, ''))) > 0 and ac.fecha_verificacion is not null,
                         'detalle', 'Definí cómo y cuándo se verifica la eficacia'))
    when 'en_ejecucion' then jsonb_build_array(
      jsonb_build_object('clave', 'tareas_hechas', 'ok', t.activas > 0 and t.hechas = t.activas,
                         'detalle', 'Faltan ' || (t.activas - t.hechas) || ' tareas por terminar'))
    else '[]'::jsonb end
  from public.acciones ac
  cross join lateral (
    select count(*) filter (where x.activo) as activas,
           count(*) filter (where x.activo and x.estado = 'hecha') as hechas,
           count(*) filter (where x.activo and x.ronda = ac.ronda) as de_la_ronda,
           count(*) filter (where x.activo and (x.responsable_id is null or x.fecha_limite is null)) as sin_responsable
      from public.tareas x where x.accion_id = ac.id) t
  where ac.id = accion
$$;

-- ---------------------------------------------------------------------------
-- Protección de datos (además del estado, que cuida app.proteger_estado)
-- ---------------------------------------------------------------------------

create function app.proteger_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  motivo text;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.reportado_por := (select auth.uid());
    if new.clasificacion is not null or new.gravedad is not null or new.requiere_accion is not null
       or new.accion_id is not null or new.motivo_cierre is not null then
      raise exception 'La clasificación se hace después, con la bandeja de eventos' using errcode = 'P0001';
    end if;
  else
    if new.organizacion_id <> old.organizacion_id or new.servicio_id <> old.servicio_id
       or new.reportado_por is distinct from old.reportado_por or new.codigo <> old.codigo then
      raise exception 'Un evento no cambia de servicio, código ni de quien lo reportó' using errcode = 'P0001';
    end if;
    if (to_jsonb(new) - 'actualizado_en' - 'activo') <> (to_jsonb(old) - 'actualizado_en' - 'activo') then
      if old.estado <> 'registrado' then
        raise exception 'El evento ya está clasificado: no se edita' using errcode = 'P0001';
      end if;
      if new.clasificacion is distinct from old.clasificacion or new.gravedad is distinct from old.gravedad
         or new.requiere_accion is distinct from old.requiere_accion or new.accion_id is distinct from old.accion_id
         or new.motivo_cierre is distinct from old.motivo_cierre then
        raise exception 'La clasificación se hace con la bandeja de eventos' using errcode = 'P0001';
      end if;
    end if;
  end if;
  motivo := app.motivo_acciones_bloqueado(new.servicio_id);
  if motivo is not null then
    raise exception '%', motivo using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Acciones: se crean con G (o desde un evento, en la función); los datos de análisis y plan
-- los edita el responsable o quien gestiona mientras la acción está abierta o en análisis;
-- fechas y método de verificación, también en ejecución. Lo demás, solo las transiciones.
create function app.proteger_accion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  motivo text;
  libres text[] := array['actualizado_en', 'activo'];
  cambios jsonb;
  k text;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not app.puede(new.organizacion_id, new.servicio_id, 'acciones', 'G') then
      raise exception 'No podés crear acciones en este servicio' using errcode = '42501';
    end if;
    if new.origen = 'evento' then
      raise exception 'Las acciones de un evento se crean desde la bandeja de eventos' using errcode = 'P0001';
    end if;
    if new.ronda <> 1 or new.eficaz is not null or new.verificador_id is not null or new.cerrada_en is not null
       or new.pdf_adjunto_id is not null or new.motivo_cancelacion is not null then
      raise exception 'Una acción nueva nace sin verificación ni cierre' using errcode = 'P0001';
    end if;
  else
    if not app.lleva_accion(old.organizacion_id, old.servicio_id, old.responsable_id) then
      raise exception 'Solo el responsable o quien gestiona acciones la edita' using errcode = '42501';
    end if;
    if old.estado in ('en_verificacion', 'cerrada', 'cancelada') then
      raise exception 'La acción está %: ya no se edita', lower(app.nombre_estado_accion(old.estado))
        using errcode = 'P0001';
    end if;
    -- Campos editables según el estado.
    if old.estado = 'en_ejecucion' then
      libres := libres || array['fecha_plan', 'metodo_verificacion', 'fecha_verificacion'];
    else
      libres := libres || array['titulo', 'tipo_accion', 'descripcion', 'contencion', 'metodo_analisis',
                                'analisis', 'causa_raiz', 'fecha_plan', 'metodo_verificacion',
                                'fecha_verificacion'];
    end if;
    if new.responsable_id is distinct from old.responsable_id then
      if not app.puede(old.organizacion_id, old.servicio_id, 'acciones', 'G') then
        raise exception 'Solo quien gestiona acciones cambia el responsable' using errcode = '42501';
      end if;
      if new.responsable_id is not null and not app.es_miembro_de(new.organizacion_id, new.responsable_id) then
        raise exception 'El responsable no es parte de la organización' using errcode = 'P0001';
      end if;
      libres := libres || array['responsable_id'];
    end if;
    select jsonb_object_agg(n.key, n.value) into cambios
      from jsonb_each(to_jsonb(new)) n
     where n.value is distinct from (to_jsonb(old) -> n.key);
    for k in select jsonb_object_keys(coalesce(cambios, '{}')) loop
      if k <> all (libres) then
        raise exception 'Ese dato de la acción no se cambia ahora (%)', k using errcode = 'P0001';
      end if;
    end loop;
  end if;
  if new.responsable_id is not null and not app.es_miembro_de(new.organizacion_id, new.responsable_id) then
    raise exception 'El responsable no es parte de la organización' using errcode = 'P0001';
  end if;
  motivo := app.motivo_acciones_bloqueado(new.servicio_id);
  if motivo is not null then
    raise exception '%', motivo using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Tareas: las crea y edita el responsable de la acción o quien gestiona, con la acción en
-- análisis o en ejecución. Estado y avance van por app.tarea_accion_actualizar.
create function app.proteger_tarea() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ac public.acciones;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  select * into ac from public.acciones a where a.id = new.accion_id;
  if not found or not app.lleva_accion(ac.organizacion_id, ac.servicio_id, ac.responsable_id) then
    raise exception 'Solo el responsable de la acción o quien gestiona acciones arma el plan' using errcode = '42501';
  end if;
  if new.servicio_id <> ac.servicio_id or new.organizacion_id <> ac.organizacion_id then
    raise exception 'La tarea va en el servicio de su acción' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' then
    if new.accion_id <> old.accion_id then
      raise exception 'Una tarea no cambia de acción' using errcode = 'P0001';
    end if;
    if new.avance <> old.avance or new.fecha_hecha is distinct from old.fecha_hecha then
      raise exception 'El avance se carga con «Actualizar avance»' using errcode = 'P0001';
    end if;
    if new.ronda <> old.ronda then
      raise exception 'La ronda de la tarea no cambia' using errcode = 'P0001';
    end if;
  else
    if new.avance <> 0 or new.fecha_hecha is not null then
      raise exception 'Una tarea nueva arranca sin avance' using errcode = 'P0001';
    end if;
    new.ronda := ac.ronda;
  end if;
  if ac.estado not in ('abierta', 'en_analisis', 'en_ejecucion') then
    raise exception 'El plan se arma con la acción en análisis o en ejecución' using errcode = 'P0001';
  end if;
  if new.responsable_id is not null and not app.es_miembro_de(new.organizacion_id, new.responsable_id) then
    raise exception 'El responsable no es parte de la organización' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Transiciones
-- ---------------------------------------------------------------------------

-- Evento: clasificar, crear_accion, cerrar_sin_accion, descartar. Devuelve el estado nuevo o,
-- en crear_accion, el id de la acción creada.
--   datos (clasificar): clasificacion, gravedad, requiere_accion
--   datos (crear_accion): titulo, tipo_accion, responsable_id, fecha_plan
--   datos (cerrar_sin_accion, descartar): motivo
create function app.evento_transicion(evento uuid, accion text, datos jsonb default '{}')
returns text
language plpgsql security definer set search_path = '' as $$
declare
  e public.eventos;
  nuevo text;
  grav text;
  req boolean;
  motivo text := nullif(trim(coalesce(datos ->> 'motivo', '')), '');
  nueva_accion uuid;
  resp uuid;
  detalle jsonb := '{}';
  motivo_bloqueo text;
begin
  select * into e from public.eventos where id = evento and activo for update;
  if not found or not app.puede(e.organizacion_id, e.servicio_id, 'acciones', 'V')
     or not (app.ve_acciones(e.organizacion_id, e.servicio_id) or e.reportado_por = (select auth.uid())) then
    raise exception 'No encontramos el evento' using errcode = 'P0002';
  end if;
  if not app.puede(e.organizacion_id, e.servicio_id, 'acciones', 'G') then
    raise exception 'Solo quien gestiona acciones clasifica eventos' using errcode = '42501';
  end if;
  motivo_bloqueo := app.motivo_acciones_bloqueado(e.servicio_id);
  if motivo_bloqueo is not null then
    raise exception '%', motivo_bloqueo using errcode = 'P0001';
  end if;

  perform set_config('app.en_transicion', 'on', true);
  case accion
    when 'clasificar' then
      if e.estado <> 'registrado' then
        raise exception 'El evento ya está clasificado' using errcode = 'P0001';
      end if;
      grav := datos ->> 'gravedad';
      if grav is null or grav not in ('baja', 'media', 'alta', 'critica') then
        raise exception 'Elegí la gravedad del evento' using errcode = 'P0001';
      end if;
      if nullif(trim(coalesce(datos ->> 'clasificacion', '')), '') is null then
        raise exception 'Elegí la clasificación del evento' using errcode = 'P0001';
      end if;
      req := grav in ('alta', 'critica') or coalesce((datos ->> 'requiere_accion')::boolean, false);
      update public.eventos
         set estado = 'clasificado', clasificacion = trim(datos ->> 'clasificacion'), gravedad = grav,
             requiere_accion = req, clasificado_por = (select auth.uid()), clasificado_en = now()
       where id = e.id;
      nuevo := 'clasificado';
      detalle := jsonb_build_object('clasificacion', trim(datos ->> 'clasificacion'), 'gravedad', grav,
                                    'requiere_accion', req);

    when 'crear_accion' then
      if e.estado <> 'clasificado' then
        raise exception 'Primero clasificá el evento' using errcode = 'P0001';
      end if;
      resp := nullif(datos ->> 'responsable_id', '')::uuid;
      if resp is null then
        raise exception 'Elegí quién es responsable de la acción' using errcode = 'P0001';
      end if;
      if not app.es_miembro_de(e.organizacion_id, resp) then
        raise exception 'El responsable no es parte de la organización' using errcode = 'P0001';
      end if;
      insert into public.acciones (organizacion_id, servicio_id, titulo, tipo_accion, origen, origen_id,
                                   descripcion, contencion, responsable_id, fecha_plan, creado_por)
      values (e.organizacion_id, e.servicio_id,
              coalesce(nullif(trim(coalesce(datos ->> 'titulo', '')), ''), left(e.descripcion, 120)),
              coalesce(nullif(datos ->> 'tipo_accion', ''), 'correctiva'), 'evento', e.id,
              e.descripcion, e.contencion, resp, nullif(datos ->> 'fecha_plan', '')::date, (select auth.uid()))
      returning id into nueva_accion;
      update public.eventos set estado = 'con_accion', accion_id = nueva_accion where id = e.id;
      nuevo := 'con_accion';
      detalle := jsonb_build_object('accion_id', nueva_accion);
      perform app.registrar_historial(e.organizacion_id, e.servicio_id, 'acciones', 'acciones', nueva_accion,
        'alta', null, 'abierta', jsonb_build_object('origen', 'evento', 'evento', e.codigo));
      perform app.avisar_accion(nueva_accion, 'accion_asignada', resp, null);

    when 'cerrar_sin_accion' then
      if e.estado <> 'clasificado' then
        raise exception 'Primero clasificá el evento' using errcode = 'P0001';
      end if;
      if e.requiere_accion then
        raise exception 'Este evento requiere una acción (gravedad %)', e.gravedad using errcode = 'P0001';
      end if;
      if motivo is null then
        raise exception 'Contá por qué se cierra sin acción' using errcode = 'P0001';
      end if;
      update public.eventos set estado = 'cerrado_sin_accion', motivo_cierre = motivo where id = e.id;
      nuevo := 'cerrado_sin_accion';
      detalle := jsonb_build_object('motivo', motivo);

    when 'descartar' then
      if e.estado not in ('registrado', 'clasificado') then
        raise exception 'El evento ya está cerrado' using errcode = 'P0001';
      end if;
      if motivo is null then
        raise exception 'Contá por qué se descarta' using errcode = 'P0001';
      end if;
      update public.eventos set estado = 'descartado', motivo_cierre = motivo where id = e.id;
      nuevo := 'descartado';
      detalle := jsonb_build_object('motivo', motivo);

    else
      raise exception 'Acción desconocida: %', accion using errcode = '22023';
  end case;
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(e.organizacion_id, e.servicio_id, 'acciones', 'eventos', e.id,
    accion, e.estado, nuevo, detalle);

  -- Aviso a quien lo reportó cuando el evento se resuelve.
  if nuevo in ('con_accion', 'cerrado_sin_accion', 'descartado')
     and e.reportado_por is not null and e.reportado_por <> (select auth.uid()) then
    perform app.notificar(e.reportado_por, e.organizacion_id, 'evento_resuelto',
      jsonb_build_object('codigo', e.codigo,
                         'resultado', case nuevo when 'con_accion' then 'tiene una acción en marcha'
                                                 when 'cerrado_sin_accion' then 'se cerró sin acción'
                                                 else 'se descartó' end,
                         'motivo', coalesce(motivo, '')),
      '/r/eventos/' || e.id, e.id);
  end if;

  return case when accion = 'crear_accion' then nueva_accion::text else nuevo end;
end $$;

-- Aviso sobre una acción: tipo de plantilla, destinatario y comentario opcional.
create function app.avisar_accion(accion uuid, tipo text, destinatario uuid, comentario text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  ac public.acciones;
begin
  if destinatario is null then return; end if;
  select * into ac from public.acciones where id = accion;
  perform app.notificar(destinatario, ac.organizacion_id, tipo,
    jsonb_build_object(
      'codigo', ac.codigo, 'titulo', ac.titulo,
      'servicio', (select s.nombre from public.servicios s where s.id = ac.servicio_id),
      'estado', app.nombre_estado_accion(ac.estado), 'ronda', ac.ronda,
      'persona', coalesce(app.nombre_usuario((select auth.uid())), 'AlDía'),
      'fecha', coalesce(to_char(ac.fecha_plan, 'DD/MM/YYYY'), 'sin fecha'),
      'comentario', coalesce(comentario, '')),
    '/r/acciones/' || ac.id, ac.id);
end $$;

-- Acción: iniciar_analisis, pasar_a_ejecucion, pasar_a_verificacion, verificar, cancelar.
--   datos (verificar): eficaz (bool), comentario (obligatorio)
--   datos (cancelar): motivo
-- Devuelve el estado nuevo.
create function app.accion_transicion(accion uuid, paso text, datos jsonb default '{}')
returns text
language plpgsql security definer set search_path = '' as $$
declare
  ac public.acciones;
  nuevo text;
  comentario text := nullif(trim(coalesce(datos ->> 'comentario', datos ->> 'motivo', '')), '');
  ef boolean;
  max_rondas int;
  detalle jsonb := '{}';
  quien uuid;
  motivo_bloqueo text;
begin
  select * into ac from public.acciones where id = accion and activo for update;
  if not found or not app.ve_accion(ac.organizacion_id, ac.servicio_id, ac.id, ac.responsable_id) then
    raise exception 'No encontramos la acción' using errcode = 'P0002';
  end if;
  motivo_bloqueo := app.motivo_acciones_bloqueado(ac.servicio_id);
  if motivo_bloqueo is not null then
    raise exception '%', motivo_bloqueo using errcode = 'P0001';
  end if;

  case paso
    when 'iniciar_analisis' then
      if not app.lleva_accion(ac.organizacion_id, ac.servicio_id, ac.responsable_id) then
        raise exception 'Solo el responsable o quien gestiona acciones la lleva adelante' using errcode = '42501';
      end if;
      if ac.estado <> 'abierta' then
        raise exception 'La acción no está abierta' using errcode = 'P0001';
      end if;
      if ac.responsable_id is null then
        raise exception 'Asigná un responsable antes de empezar el análisis' using errcode = 'P0001';
      end if;
      nuevo := 'en_analisis';

    when 'pasar_a_ejecucion' then
      if not app.lleva_accion(ac.organizacion_id, ac.servicio_id, ac.responsable_id) then
        raise exception 'Solo el responsable o quien gestiona acciones la lleva adelante' using errcode = '42501';
      end if;
      if ac.estado <> 'en_analisis' then
        raise exception 'La acción no está en análisis' using errcode = 'P0001';
      end if;
      perform app.exigir_checklist(app.checklist_accion(ac.id), 'Para pasar a ejecución falta');
      nuevo := 'en_ejecucion';
      -- Aviso a cada responsable de tarea (sin repetir y sin avisarse a uno mismo).
      for quien in
        select distinct t.responsable_id from public.tareas t
         where t.accion_id = ac.id and t.activo and t.responsable_id is not null
           and t.responsable_id <> (select auth.uid())
      loop
        perform app.avisar_accion(ac.id, 'tarea_asignada', quien, null);
      end loop;

    when 'pasar_a_verificacion' then
      if not app.lleva_accion(ac.organizacion_id, ac.servicio_id, ac.responsable_id) then
        raise exception 'Solo el responsable o quien gestiona acciones la lleva adelante' using errcode = '42501';
      end if;
      if ac.estado <> 'en_ejecucion' then
        raise exception 'La acción no está en ejecución' using errcode = 'P0001';
      end if;
      perform app.exigir_checklist(app.checklist_accion(ac.id), 'Para pasar a verificación falta');
      nuevo := 'en_verificacion';

    when 'verificar' then
      if ac.estado <> 'en_verificacion' then
        raise exception 'La acción no está en verificación' using errcode = 'P0001';
      end if;
      if not app.puede(ac.organizacion_id, ac.servicio_id, 'acciones', 'A') then
        raise exception 'La eficacia la verifica Calidad' using errcode = '42501';
      end if;
      if not app.puede_verificar(ac.id) then
        raise exception 'No podés verificar una acción en la que sos responsable de la acción o de una tarea'
          using errcode = '42501';
      end if;
      if datos ->> 'eficaz' is null then
        raise exception 'Indicá si la acción fue eficaz' using errcode = 'P0001';
      end if;
      ef := (datos ->> 'eficaz')::boolean;
      if comentario is null then
        raise exception 'Contá qué evidencia revisaste' using errcode = 'P0001';
      end if;
      nuevo := case when ef then 'cerrada' else 'en_analisis' end;

    when 'cancelar' then
      if not app.puede(ac.organizacion_id, ac.servicio_id, 'acciones', 'G') then
        raise exception 'Solo quien gestiona acciones las cancela' using errcode = '42501';
      end if;
      if ac.estado in ('cerrada', 'cancelada') then
        raise exception 'La acción ya está %', lower(app.nombre_estado_accion(ac.estado)) using errcode = 'P0001';
      end if;
      if comentario is null then
        raise exception 'Contá por qué se cancela' using errcode = 'P0001';
      end if;
      nuevo := 'cancelada';

    else
      raise exception 'Paso desconocido: %', paso using errcode = '22023';
  end case;

  perform set_config('app.en_transicion', 'on', true);
  if paso = 'verificar' then
    update public.acciones
       set estado = nuevo, eficaz = ef, verificador_id = (select auth.uid()), verificado_en = now(),
           ronda = case when ef then ronda else ronda + 1 end,
           cerrada_en = case when ef then now() end
     where id = ac.id;
    detalle := jsonb_build_object('eficaz', ef, 'comentario', comentario, 'ronda', ac.ronda);
  elsif paso = 'cancelar' then
    update public.acciones set estado = nuevo, motivo_cancelacion = comentario where id = ac.id;
    detalle := jsonb_build_object('motivo', comentario);
  else
    update public.acciones set estado = nuevo where id = ac.id;
    if comentario is not null then
      detalle := jsonb_build_object('comentario', comentario);
    end if;
  end if;
  -- Una reapertura deja las tareas hechas como estaban: el plan nuevo suma tareas.
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(ac.organizacion_id, ac.servicio_id, 'acciones', 'acciones', ac.id,
    case when paso = 'verificar' and not ef then 'reabrir' else paso end, ac.estado, nuevo, detalle);

  -- Actualización del origen: el evento registra el cierre o la reapertura de su acción.
  if ac.origen = 'evento' and ac.origen_id is not null and nuevo in ('cerrada', 'cancelada', 'en_analisis')
     and paso in ('verificar', 'cancelar') then
    perform app.registrar_historial(ac.organizacion_id, ac.servicio_id, 'acciones', 'eventos', ac.origen_id,
      case nuevo when 'cerrada' then 'accion_cerrada' when 'cancelada' then 'accion_cancelada'
                 else 'accion_reabierta' end,
      null, null, jsonb_build_object('accion', ac.codigo));
  end if;

  -- Avisos.
  if paso = 'pasar_a_verificacion' then
    for quien in
      select u from app.aprobadores(ac.organizacion_id, ac.servicio_id, 'acciones') u
       where u <> (select auth.uid()) and u is distinct from ac.responsable_id
    loop
      perform app.avisar_accion(ac.id, 'accion_para_verificar', quien, null);
    end loop;
  elsif paso = 'verificar' and ef then
    perform app.avisar_accion(ac.id, 'accion_cerrada', ac.responsable_id, comentario);
  elsif paso = 'verificar' then
    perform app.avisar_accion(ac.id, 'accion_reabierta', ac.responsable_id, comentario);
    max_rondas := coalesce(app.parametro_num(ac.organizacion_id, ac.servicio_id, 'max_rondas_accion'), 3)::int;
    if ac.ronda + 1 > max_rondas then
      for quien in select app.con_perfil(ac.organizacion_id, ac.servicio_id, 'dueno_sgc') loop
        perform app.avisar_accion(ac.id, 'accion_rondas_excedidas', quien, comentario);
      end loop;
    end if;
  elsif paso = 'cancelar' and ac.responsable_id is distinct from (select auth.uid()) then
    perform app.avisar_accion(ac.id, 'accion_cancelada', ac.responsable_id, comentario);
  end if;

  return nuevo;
end $$;

-- Tarea de una acción: estado y avance. La mueve su responsable, el responsable de la acción
-- o quien gestiona acciones, con la acción en ejecución. Hecha = avance 100.
create function app.tarea_accion_actualizar(tarea uuid, estado_nuevo text default null,
                                            avance_nuevo int default null, comentario text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.tareas;
  ac public.acciones;
  est text;
  av int;
begin
  select * into t from public.tareas where id = tarea and activo for update;
  if found then
    select * into ac from public.acciones where id = t.accion_id;
  end if;
  if not found or not app.ve_accion(ac.organizacion_id, ac.servicio_id, ac.id, ac.responsable_id) then
    raise exception 'No encontramos la tarea' using errcode = 'P0002';
  end if;
  if not (t.responsable_id = (select auth.uid())
          or app.lleva_accion(ac.organizacion_id, ac.servicio_id, ac.responsable_id)) then
    raise exception 'Solo el responsable de la tarea o de la acción la actualiza' using errcode = '42501';
  end if;
  if ac.estado <> 'en_ejecucion' then
    raise exception 'Las tareas se mueven con la acción en ejecución' using errcode = 'P0001';
  end if;
  est := coalesce(estado_nuevo, t.estado);
  if est not in ('pendiente', 'en_curso', 'hecha') then
    raise exception 'Estado de tarea desconocido: %', est using errcode = '22023';
  end if;
  av := case when est = 'hecha' then 100
             when estado_nuevo is not null and est = 'pendiente' then 0
             else coalesce(avance_nuevo, t.avance) end;
  if av < 0 or av > 100 then
    raise exception 'El avance va de 0 a 100' using errcode = '22023';
  end if;
  if est <> 'hecha' and av = 100 then
    est := 'hecha';
  elsif est = 'pendiente' and av > 0 then
    est := 'en_curso';
  end if;
  if est = t.estado and av = t.avance then
    raise exception 'La tarea ya está así' using errcode = 'P0001';
  end if;

  perform set_config('app.en_transicion', 'on', true);
  update public.tareas
     set estado = est, avance = av,
         fecha_hecha = case when est = 'hecha' then coalesce(t.fecha_hecha, current_date) end
   where id = t.id;
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(t.organizacion_id, t.servicio_id, 'acciones', 'tareas', t.id,
    case when est <> t.estado then 'transicion' else 'avance' end, t.estado, est,
    jsonb_build_object('avance', av, 'accion', ac.codigo)
      || case when comentario is null then '{}'::jsonb else jsonb_build_object('comentario', comentario) end);
  -- El historial de la acción muestra también el avance de su plan.
  perform app.registrar_historial(ac.organizacion_id, ac.servicio_id, 'acciones', 'acciones', ac.id,
    'tarea', null, null, jsonb_build_object('tarea', t.titulo, 'estado', est, 'avance', av)
      || case when comentario is null then '{}'::jsonb else jsonb_build_object('comentario', comentario) end);

  -- Plan completo: aviso al responsable de la acción.
  if est = 'hecha' and ac.responsable_id is distinct from (select auth.uid())
     and not exists (select 1 from public.tareas x
                      where x.accion_id = ac.id and x.activo and x.estado <> 'hecha') then
    perform app.avisar_accion(ac.id, 'accion_plan_completo', ac.responsable_id, null);
  end if;
end $$;

-- Aviso a quienes gestionan acciones cuando entra un evento nuevo.
create function app.avisar_evento_nuevo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  quien uuid;
begin
  for quien in select app.gestores_acciones(new.organizacion_id, new.servicio_id) loop
    continue when quien = new.reportado_por;
    perform app.notificar(quien, new.organizacion_id, 'evento_nuevo',
      jsonb_build_object('codigo', new.codigo, 'tipo', new.tipo_evento,
                         'servicio', (select s.nombre from public.servicios s where s.id = new.servicio_id),
                         'persona', coalesce(app.nombre_usuario(new.reportado_por), 'Alguien'),
                         'descripcion', left(new.descripcion, 200)),
      '/r/eventos/' || new.id, new.id);
  end loop;
  return new;
end $$;

-- Historial de altas y ediciones (las transiciones lo escriben en su función).
create function app.historial_motor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n jsonb := to_jsonb(new);
  v jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  cambios text[];
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into cambios
      from jsonb_object_keys(n) k
     where k not in ('actualizado_en') and n -> k is distinct from v -> k;
    if cambios is null then return new; end if;
  end if;
  perform app.registrar_historial(
    (n ->> 'organizacion_id')::uuid, (n ->> 'servicio_id')::uuid, 'acciones', tg_table_name, (n ->> 'id')::uuid,
    case when tg_op = 'INSERT' then 'alta'
         when (v ->> 'activo')::boolean and not (n ->> 'activo')::boolean then 'baja'
         else 'edicion' end,
    null, case when tg_op = 'INSERT' then n ->> 'estado' end,
    case when tg_op = 'UPDATE' then jsonb_build_object('campos', to_jsonb(cambios)) else '{}'::jsonb end);
  -- Las tareas también dejan rastro en su acción.
  if tg_table_name = 'tareas' then
    perform app.registrar_historial(
      (n ->> 'organizacion_id')::uuid, (n ->> 'servicio_id')::uuid, 'acciones', 'acciones',
      (n ->> 'accion_id')::uuid, case when tg_op = 'INSERT' then 'tarea_alta' else 'tarea_edicion' end,
      null, null, jsonb_build_object('tarea', n ->> 'titulo'));
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tocar before update on public.eventos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.acciones for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.tareas for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.eventos for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.acciones for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.tareas for each row execute function app.completar_creado_por();

create trigger codigo before insert on public.eventos for each row execute function app.asignar_codigo('EVT');
create trigger codigo before insert on public.acciones for each row execute function app.asignar_codigo('ACC');

create trigger proteger before insert or update on public.eventos
  for each row execute function app.proteger_evento();
create trigger proteger before insert or update on public.acciones
  for each row execute function app.proteger_accion();
create trigger proteger before insert or update on public.tareas
  for each row execute function app.proteger_tarea();

create trigger estado before insert or update on public.eventos
  for each row execute function app.proteger_estado('registrado');
create trigger estado before insert or update on public.acciones
  for each row execute function app.proteger_estado('abierta');
create trigger estado before insert or update on public.tareas
  for each row execute function app.proteger_estado('pendiente');

create trigger historial after insert or update on public.eventos
  for each row execute function app.historial_motor();
create trigger historial after insert or update on public.acciones
  for each row execute function app.historial_motor();
create trigger historial after insert or update on public.tareas
  for each row execute function app.historial_motor();

create trigger avisar after insert on public.eventos
  for each row execute function app.avisar_evento_nuevo();

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

-- Eventos: los registra cualquiera con R en acciones (el agente incluido); los ve todo el
-- módulo o quien los reportó; los edita (mientras están registrados) quien gestiona o quien
-- los reportó.
create policy ver on public.eventos for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'acciones', 'V')
         and (app.ve_acciones(organizacion_id, servicio_id) or reportado_por = (select auth.uid())));
create policy crear on public.eventos for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'acciones', 'R'));
create policy editar on public.eventos for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'acciones', 'G')
         or (reportado_por = (select auth.uid()) and app.puede(organizacion_id, servicio_id, 'acciones', 'R')))
  with check (app.puede(organizacion_id, servicio_id, 'acciones', 'G')
              or (reportado_por = (select auth.uid()) and app.puede(organizacion_id, servicio_id, 'acciones', 'R')));

create policy ver on public.acciones for select to authenticated
  using (app.ve_accion(organizacion_id, servicio_id, id, responsable_id));
create policy crear on public.acciones for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'acciones', 'G'));
create policy editar on public.acciones for update to authenticated
  using (app.lleva_accion(organizacion_id, servicio_id, responsable_id))
  with check (app.ve_accion(organizacion_id, servicio_id, id, responsable_id)
              and app.puede(organizacion_id, servicio_id, 'acciones', 'V'));

-- Tareas: las ve quien ve su acción o es su responsable.
create policy ver on public.tareas for select to authenticated
  using (responsable_id = (select auth.uid())
         or exists (select 1 from public.acciones a
                     where a.id = accion_id and app.ve_accion(a.organizacion_id, a.servicio_id, a.id, a.responsable_id)));
create policy crear on public.tareas for insert to authenticated
  with check (exists (select 1 from public.acciones a
                       where a.id = accion_id and a.organizacion_id = tareas.organizacion_id
                         and app.lleva_accion(a.organizacion_id, a.servicio_id, a.responsable_id)));
create policy editar on public.tareas for update to authenticated
  using (exists (select 1 from public.acciones a
                  where a.id = accion_id and app.lleva_accion(a.organizacion_id, a.servicio_id, a.responsable_id)))
  with check (exists (select 1 from public.acciones a
                       where a.id = accion_id and app.lleva_accion(a.organizacion_id, a.servicio_id, a.responsable_id)));

revoke all on public.eventos, public.acciones, public.tareas from anon;
revoke delete, truncate on public.eventos, public.acciones, public.tareas from authenticated;

-- ---------------------------------------------------------------------------
-- Vistas con lo calculado
-- ---------------------------------------------------------------------------

-- Acciones con vencimiento calculado y avance del plan (respeta las políticas).
create view public.v_acciones with (security_invoker = true) as
select a.*,
       (a.estado in ('abierta', 'en_analisis', 'en_ejecucion') and a.fecha_plan < current_date)
         or (a.estado = 'en_verificacion' and a.fecha_verificacion < current_date) as vencida,
       case when a.estado in ('abierta', 'en_analisis', 'en_ejecucion') then a.fecha_plan
            when a.estado = 'en_verificacion' then a.fecha_verificacion end as proximo_vencimiento,
       coalesce(t.activas, 0)::int as tareas_total,
       coalesce(t.hechas, 0)::int as tareas_hechas,
       coalesce(t.avance, 0)::int as avance,
       -- Los nombres van en la vista: quien ve la acción (el agente, por «lo propio») no lee
       -- la tabla de personas completa.
       app.nombre_usuario(a.responsable_id) as responsable_nombre,
       app.nombre_usuario(a.verificador_id) as verificador_nombre
  from public.acciones a
  left join lateral (
    select count(*) as activas, count(*) filter (where x.estado = 'hecha') as hechas,
           round(avg(x.avance)) as avance
      from public.tareas x where x.accion_id = a.id and x.activo) t on true;

create view public.v_tareas with (security_invoker = true) as
select t.*, t.estado <> 'hecha' and t.fecha_limite < current_date as vencida,
       app.nombre_usuario(t.responsable_id) as responsable_nombre
  from public.tareas t;

revoke all on public.v_acciones, public.v_tareas from anon;
revoke insert, update, delete, truncate on public.v_acciones, public.v_tareas from authenticated;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema app from public;
grant execute on function
  app.ve_acciones(uuid, uuid), app.tengo_tarea_en(uuid), app.ve_accion(uuid, uuid, uuid, uuid),
  app.lleva_accion(uuid, uuid, uuid), app.motivo_acciones_bloqueado(uuid),
  app.nombre_estado_accion(text), app.puede_verificar(uuid, uuid), app.checklist_accion(uuid),
  app.evento_transicion(uuid, text, jsonb), app.accion_transicion(uuid, text, jsonb),
  app.tarea_accion_actualizar(uuid, text, int, text), app.es_miembro_de(uuid, uuid),
  app.nombre_usuario(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Calidad registra eventos (D-034; los detecta al auditar interacciones, Etapa 5): suma R en
-- acciones a la plantilla y a las organizaciones existentes. A sigue solo para verificar.
-- ---------------------------------------------------------------------------

insert into public.perfil_permisos (organizacion_id, perfil, modulo, verbo)
values (null, 'calidad', 'acciones', 'R');
select set_config('app.sin_auditoria', 'on', true);
insert into public.perfil_permisos (organizacion_id, perfil, modulo, verbo)
select o.id, 'calidad', 'acciones', 'R' from public.organizaciones o
on conflict do nothing;
select set_config('app.sin_auditoria', '', true);

-- ---------------------------------------------------------------------------
-- Catálogos, parámetros y plantillas de aviso (plantilla + organizaciones existentes)
-- ---------------------------------------------------------------------------

insert into public.catalogos (organizacion_id, catalogo, valor, orden) values
  (null, 'tipo_evento', 'Incumplimiento de ANS', 1),
  (null, 'tipo_evento', 'Queja del cliente', 2),
  (null, 'tipo_evento', 'Error operativo', 3),
  (null, 'tipo_evento', 'Incidente de seguridad de la información', 4),
  (null, 'tipo_evento', 'Oportunidad de mejora', 5),
  (null, 'tipo_evento', 'Otro', 9),
  (null, 'clasificacion_evento', 'No conformidad', 1),
  (null, 'clasificacion_evento', 'Observación', 2),
  (null, 'clasificacion_evento', 'Oportunidad de mejora', 3);

insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes) values
  (null, 'evento_nuevo', 'Nuevo evento {{codigo}} en {{servicio}}',
   '{{persona}} registró «{{tipo}}»: {{descripcion}}. Clasificalo desde la bandeja de eventos.', '{app,correo}', null),
  (null, 'evento_resuelto', 'Tu evento {{codigo}} {{resultado}}',
   'El evento {{codigo}} que registraste {{resultado}}. {{motivo}}', '{app}', null),
  (null, 'accion_asignada', 'Sos responsable de {{codigo}}',
   '{{persona}} te asignó la acción {{codigo}} «{{titulo}}» en {{servicio}}. Fecha del plan: {{fecha}}.', '{app,correo}', null),
  (null, 'tarea_asignada', 'Tenés tareas en {{codigo}}',
   'La acción {{codigo}} «{{titulo}}» pasó a ejecución y tenés tareas a cargo.', '{app,correo}', null),
  (null, 'accion_plan_completo', '{{codigo}}: el plan está completo',
   'Todas las tareas de {{codigo}} «{{titulo}}» están hechas. Pasala a verificación.', '{app}', null),
  (null, 'accion_para_verificar', '{{codigo}} espera verificación',
   'La acción {{codigo}} «{{titulo}}» de {{servicio}} está lista para verificar su eficacia.', '{app,correo}', null),
  (null, 'accion_cerrada', '{{codigo}} se cerró como eficaz',
   '{{persona}} verificó la acción {{codigo}} «{{titulo}}» y la cerró. {{comentario}}', '{app,correo}', null),
  (null, 'accion_reabierta', '{{codigo}} volvió a análisis (ronda {{ronda}})',
   '{{persona}} verificó que la acción {{codigo}} «{{titulo}}» no fue eficaz: {{comentario}}', '{app,correo}', null),
  (null, 'accion_rondas_excedidas', '{{codigo}} pasó el máximo de rondas',
   'La acción {{codigo}} «{{titulo}}» de {{servicio}} volvió a análisis y ya va por la ronda {{ronda}}.', '{app,correo}', null),
  (null, 'accion_cancelada', '{{codigo}} se canceló',
   '{{persona}} canceló la acción {{codigo}} «{{titulo}}»: {{comentario}}', '{app}', null);

select set_config('app.sin_auditoria', 'on', true);
insert into public.catalogos (organizacion_id, catalogo, valor, orden)
select o.id, c.catalogo, c.valor, c.orden
  from public.organizaciones o
  cross join public.catalogos c
 where c.organizacion_id is null and c.catalogo in ('tipo_evento', 'clasificacion_evento')
on conflict (organizacion_id, catalogo, valor) do nothing;
insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes)
select o.id, p.tipo, p.asunto, p.cuerpo, p.canales, p.dias_antes
  from public.organizaciones o
  cross join public.plantillas_aviso p
 where p.organizacion_id is null and (p.tipo like 'evento\_%' or p.tipo like 'accion\_%' or p.tipo = 'tarea_asignada')
on conflict (organizacion_id, tipo) do nothing;
select set_config('app.sin_auditoria', '', true);
