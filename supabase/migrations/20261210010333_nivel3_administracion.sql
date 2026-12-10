-- Etapa 3 · Nivel 3 · Administración del servicio (PLAN §5.5).
-- Miembros de los equipos, certificaciones de las personas, evaluaciones de competencias
-- (solo agregar) y la vista v_dotacion (real contra exigida por servicio, turno y puesto).
--
-- Reglas:
--   · Todo miembro es un usuario con membresía activa en la organización (D-018).
--   · Los miembros los gestiona quien tiene G en nivel3 del servicio (PM, RRHH, Supervisor)
--     con el nivel habilitado: N2 aprobada (Listo para operar, En operación o Suspendido).
--   · «Lo propio» (PLAN §6): agente y cliente ven solo lo suyo aunque tengan V en nivel3.
--     El resto ve según el alcance de su asignación; el TL, solo su equipo
--     (app.ve_nivel3).
--   · Certificaciones y evaluaciones son de la persona (sin servicio): las ve ella y quien ve
--     el nivel 3 de algún equipo donde está; las carga quien gestiona el nivel 3 de un
--     servicio donde es miembro, o de toda la organización. La persona carga sus propias
--     certificaciones (no las evalúa ella).
--   · Los archivos de las certificaciones van a «adjuntos» (módulo nivel3, entidad
--     certificaciones_persona), por eso no hay adjunto_id.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.miembros (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  equipo_id uuid,
  usuario_id uuid not null references public.usuarios (id),
  puesto_id uuid,
  coordinador_id uuid references public.usuarios (id),
  fecha_ingreso date not null default current_date,
  fecha_egreso date,
  alias_herramienta text,          -- nombre o usuario en la herramienta de tickets
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  foreign key (equipo_id, servicio_id) references public.equipos (id, servicio_id),
  foreign key (puesto_id, organizacion_id) references public.puestos (id, organizacion_id),
  check (fecha_egreso is null or fecha_egreso >= fecha_ingreso),
  check (coordinador_id is null or coordinador_id <> usuario_id)
);
create unique index miembros_uno_por_servicio on public.miembros (servicio_id, usuario_id) where activo;
create unique index miembros_alias on public.miembros (servicio_id, lower(alias_herramienta))
  where activo and alias_herramienta is not null;
create index on public.miembros (usuario_id) where activo;
create index on public.miembros (equipo_id) where activo;

create table public.certificaciones_persona (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  usuario_id uuid not null references public.usuarios (id),
  nombre text not null check (length(trim(nombre)) > 0),
  emisor text,
  fecha date,
  vence date,                      -- nulo = no vence
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (vence is null or fecha is null or vence >= fecha)
);
create index on public.certificaciones_persona (usuario_id) where activo;
create index on public.certificaciones_persona (vence) where activo and vence is not null;

-- Solo agregar: una evaluación nueva reemplaza a la anterior como «nivel actual».
create table public.eval_competencias (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  usuario_id uuid not null references public.usuarios (id),
  competencia_id uuid not null,
  nivel_actual smallint not null check (nivel_actual between 1 and 4),
  evaluador_id uuid references public.usuarios (id),
  fecha date not null default current_date,
  comentario text,
  creado_en timestamptz not null default now(),
  foreign key (competencia_id, organizacion_id) references public.competencias (id, organizacion_id)
);
create index on public.eval_competencias (usuario_id, competencia_id, fecha desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.miembros enable row level security;
alter table public.certificaciones_persona enable row level security;
alter table public.eval_competencias enable row level security;

-- ---------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------

-- Perfiles que con V en un módulo de personas ven solo lo propio (PLAN §6).
create function app.perfiles_lo_propio() returns text[]
language sql immutable set search_path = '' as $$
  select array['agente', 'cliente']
$$;

-- ¿Veo el nivel 3 de este servicio y equipo? servicio nulo = solo asignaciones de toda la
-- organización; equipo nulo = cualquier equipo del servicio. No cuenta «lo propio».
create function app.ve_nivel3(org uuid, servicio uuid, equipo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from app.mis_asignaciones() a
      join public.perfil_permisos p
        on p.organizacion_id = a.organizacion_id and p.perfil = a.perfil and p.activo
     where a.organizacion_id = org
       and p.modulo = 'nivel3'
       and a.perfil <> all (app.perfiles_lo_propio())
       and (a.servicio_id is null
            or (servicio is not null and a.servicio_id = servicio
                and (a.equipo_id is null or equipo is null or a.equipo_id = equipo))))
$$;

-- ¿Veo los datos de esta persona (certificaciones, evaluaciones)?
create function app.ve_persona(org uuid, usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select usuario = (select auth.uid())
      or app.ve_nivel3(org, null, null)
      or exists (select 1 from public.miembros m
                  where m.organizacion_id = org and m.usuario_id = usuario and m.activo
                    and app.ve_nivel3(org, m.servicio_id, m.equipo_id))
$$;

-- ¿Gestiono los datos de esta persona?
create function app.gestiona_persona(org uuid, usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.puede(org, null, 'nivel3', 'G')
      or exists (select 1 from public.miembros m
                  where m.organizacion_id = org and m.usuario_id = usuario and m.activo
                    and app.puede(org, m.servicio_id, 'nivel3', 'G'))
$$;

create function app.es_miembro_de(org uuid, usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membresias m
                  where m.organizacion_id = org and m.usuario_id = usuario and m.activo)
$$;

-- ¿El nivel 3 del servicio se puede editar? Devuelve el motivo si no.
create function app.motivo_nivel3_bloqueado(servicio uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when s.estado in ('borrador', 'definicion_revision') then 'Falta aprobar la definición del servicio'
    when s.estado = 'en_construccion' then 'Falta aprobar la construcción del servicio'
    when s.estado = 'finalizado' then 'El servicio está finalizado'
  end
  from public.servicios s where s.id = servicio
$$;

-- Estado de una certificación según su vencimiento y el parámetro de aviso.
create function app.estado_certificacion(org uuid, vence date) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when vence is null then 'sin_vencimiento'
    when vence < current_date then 'vencida'
    when vence <= current_date + coalesce(app.parametro_num(org, null, 'dias_aviso_certificacion'), 30)::int
      then 'por_vencer'
    else 'vigente'
  end
$$;

create function app.proteger_miembro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  motivo text;
begin
  if not app.puede(new.organizacion_id, new.servicio_id, 'nivel3', 'G') then
    raise exception 'No podés gestionar el equipo de este servicio' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.organizacion_id <> old.organizacion_id
                           or new.servicio_id <> old.servicio_id
                           or new.usuario_id <> old.usuario_id) then
    raise exception 'Un miembro no cambia de persona ni de servicio: dalo de baja y cargalo de nuevo'
      using errcode = 'P0001';
  end if;
  if not app.es_miembro_de(new.organizacion_id, new.usuario_id) then
    raise exception 'La persona no es parte de la organización: invitala primero' using errcode = 'P0001';
  end if;
  if new.coordinador_id is not null and not app.es_miembro_de(new.organizacion_id, new.coordinador_id) then
    raise exception 'El coordinador no es parte de la organización' using errcode = 'P0001';
  end if;
  motivo := app.motivo_nivel3_bloqueado(new.servicio_id);
  if motivo is not null then
    raise exception '%', motivo using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Certificaciones y evaluaciones: la persona tiene que ser de la organización.
create function app.proteger_dato_persona() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.es_miembro_de(new.organizacion_id, new.usuario_id) then
    raise exception 'La persona no es parte de la organización' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and (new.organizacion_id <> old.organizacion_id or new.usuario_id <> old.usuario_id) then
    raise exception 'El registro no cambia de persona' using errcode = 'P0001';
  end if;
  if tg_table_name = 'eval_competencias' then
    new.evaluador_id := (select auth.uid());
    if new.usuario_id = new.evaluador_id then
      raise exception 'Nadie se evalúa a sí mismo' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tocar before update on public.miembros for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.certificaciones_persona for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.miembros for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.certificaciones_persona for each row execute function app.completar_creado_por();

create trigger proteger before insert or update on public.miembros
  for each row execute function app.proteger_miembro();
create trigger proteger before insert or update on public.certificaciones_persona
  for each row execute function app.proteger_dato_persona();
create trigger proteger before insert on public.eval_competencias
  for each row execute function app.proteger_dato_persona();
create trigger solo_agregar before update or delete on public.eval_competencias
  for each row execute function app.impedir_cambios();

create trigger historial after insert or update on public.miembros
  for each row execute function app.historial_alta_cambio('nivel3');
create trigger historial after insert or update on public.certificaciones_persona
  for each row execute function app.historial_alta_cambio('nivel3');
create trigger historial after insert on public.eval_competencias
  for each row execute function app.historial_alta_cambio('nivel3');

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

create policy ver on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid())
         or app.ve_nivel3(organizacion_id, servicio_id, equipo_id));
create policy crear on public.miembros for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel3', 'G'));
create policy editar on public.miembros for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel3', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel3', 'G'));

create policy ver on public.certificaciones_persona for select to authenticated
  using (app.ve_persona(organizacion_id, usuario_id));
create policy crear on public.certificaciones_persona for insert to authenticated
  with check (usuario_id = (select auth.uid()) or app.gestiona_persona(organizacion_id, usuario_id));
create policy editar on public.certificaciones_persona for update to authenticated
  using (usuario_id = (select auth.uid()) or app.gestiona_persona(organizacion_id, usuario_id))
  with check (usuario_id = (select auth.uid()) or app.gestiona_persona(organizacion_id, usuario_id));

create policy ver on public.eval_competencias for select to authenticated
  using (app.ve_persona(organizacion_id, usuario_id));
create policy crear on public.eval_competencias for insert to authenticated
  with check (app.gestiona_persona(organizacion_id, usuario_id));

revoke all on public.miembros, public.certificaciones_persona, public.eval_competencias from anon;
revoke delete, truncate on public.miembros, public.certificaciones_persona from authenticated;
revoke update, delete, truncate on public.eval_competencias from authenticated;

-- ---------------------------------------------------------------------------
-- Vistas
-- ---------------------------------------------------------------------------

-- Certificaciones con su estado (respeta las políticas de la tabla).
create view public.v_certificaciones with (security_invoker = true) as
select c.*, app.estado_certificacion(c.organizacion_id, c.vence) as estado
  from public.certificaciones_persona c;

-- Dotación real contra exigida, por servicio, turno y puesto (PLAN §5.5).
--   · Exigida: requisitos_dotacion mapeados a puesto (D-019). Turno nulo = todo el servicio.
--   · Real: miembros activos, ya ingresados y sin egreso, por el turno de su equipo.
--   · Puestos con gente y sin exigencia aparecen con exigida 0.
--   · Requisitos sin mapear aparecen con puesto_id nulo para que la pantalla avise.
-- La ve quien ve el nivel 3 del servicio (sin «lo propio»); son cantidades del servicio.
create view public.v_dotacion with (security_barrier = true) as
with req as (
  select r.organizacion_id, r.servicio_id, r.puesto_id, r.turno_id,
         min(r.puesto_nombre) as puesto_nombre, sum(r.cantidad)::int as exigida
    from public.requisitos_dotacion r
   where r.activo
   group by r.organizacion_id, r.servicio_id, r.puesto_id, r.turno_id,
            case when r.puesto_id is null then r.id end
),
real as (
  select m.organizacion_id, m.servicio_id, m.puesto_id, e.turno_id, m.id
    from public.miembros m
    left join public.equipos e on e.id = m.equipo_id and e.activo
   where m.activo
     and m.fecha_ingreso <= current_date
     and (m.fecha_egreso is null or m.fecha_egreso > current_date)
),
filas as (
  select req.organizacion_id, req.servicio_id, req.puesto_id, req.turno_id, req.puesto_nombre, req.exigida,
         (select count(*)::int from real
           where real.servicio_id = req.servicio_id and real.puesto_id = req.puesto_id
             and (req.turno_id is null or real.turno_id = req.turno_id)) as real
    from req
  union all
  select real.organizacion_id, real.servicio_id, real.puesto_id, real.turno_id, null, 0, count(*)::int
    from real
   where real.puesto_id is null
      or not exists (select 1 from req
                      where req.servicio_id = real.servicio_id and req.puesto_id = real.puesto_id
                        and (req.turno_id is null or req.turno_id is not distinct from real.turno_id))
   group by real.organizacion_id, real.servicio_id, real.puesto_id, real.turno_id
)
select f.organizacion_id, f.servicio_id, f.turno_id, t.nombre as turno_nombre,
       f.puesto_id, coalesce(p.nombre, f.puesto_nombre) as puesto_nombre,
       f.exigida, f.real, greatest(f.exigida - f.real, 0) as faltante
  from filas f
  left join public.turnos t on t.id = f.turno_id
  left join public.puestos p on p.id = f.puesto_id
 where app.ve_nivel3(f.organizacion_id, f.servicio_id, null);

revoke all on public.v_certificaciones, public.v_dotacion from anon;
grant select on public.v_certificaciones, public.v_dotacion to authenticated;

revoke execute on all functions in schema app from public;
grant execute on function
  app.ve_nivel3(uuid, uuid, uuid), app.ve_persona(uuid, uuid), app.gestiona_persona(uuid, uuid),
  app.es_miembro_de(uuid, uuid), app.motivo_nivel3_bloqueado(uuid), app.estado_certificacion(uuid, date),
  app.perfiles_lo_propio()
to authenticated;

-- ---------------------------------------------------------------------------
-- Parámetros globales (D-016, D-017)
-- ---------------------------------------------------------------------------

insert into public.parametros (organizacion_id, servicio_id, clave, valor_num, descripcion) values
  (null, null, 'dotacion_minima_pct', 100, 'Porcentaje de la dotación exigida que pide la compuerta N3'),
  (null, null, 'dias_aviso_certificacion', 30, 'Días de anticipación del aviso de vencimiento de una certificación');
