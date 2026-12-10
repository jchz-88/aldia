-- Etapa 3 · Nivel 2 · Construcción del servicio (PLAN §5.4).
-- Turnos, puestos, competencias, competencias por puesto, catálogo de servicios, plan de
-- transición, turno de cada equipo, edición de indicadores y mapeo de la dotación exigida
-- a puesto y turno (D-019).
--
-- Reglas:
--   · Puestos, competencias y puesto_competencias son de la organización: los ve cualquier
--     miembro y los gestiona quien gestiona el nivel 2 en toda la organización o en alguno
--     de sus servicios (PM y RRHH en la plantilla).
--   · Lo del servicio (turnos, catálogo, plan de transición, indicadores) lo ve quien ve el
--     nivel 2 y lo gestiona quien lo gestiona. Se edita con el nivel habilitado (N1 aprobada),
--     sin compuerta N2 pendiente y con el servicio sin finalizar (app.proteger_nivel2).
--   · Un indicador nacido de un ANS conserva meta, sentido y unidad del contrato; se edita
--     fórmula, frecuencia, umbral, fuente y responsable. Los manuales se editan completos.
--   · Las tareas del plan de transición cambian de estado solo con app.tarea_transicion.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  nombre text not null check (length(trim(nombre)) > 0),
  dias smallint[] not null check (cardinality(dias) > 0 and dias <@ array[1,2,3,4,5,6,7]::smallint[]),
  hora_desde time not null,
  hora_hasta time not null,          -- menor que hora_desde = cruza la medianoche
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (id, servicio_id),
  check (hora_desde <> hora_hasta)
);
create index on public.turnos (servicio_id) where activo;

alter table public.equipos add column turno_id uuid;
alter table public.equipos add foreign key (turno_id, servicio_id) references public.turnos (id, servicio_id);

create table public.puestos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  nombre text not null check (length(trim(nombre)) > 0),
  mision text,
  responsabilidades text,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (id, organizacion_id)
);
create unique index puestos_nombre on public.puestos (organizacion_id, lower(nombre)) where activo;

-- Escala de niveles 1 a 4 (DP-06): 1 Básico · 2 Intermedio · 3 Avanzado · 4 Experto.
-- niveles_descriptos: {"1": "qué se espera en el nivel 1", ...}
create table public.competencias (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  nombre text not null check (length(trim(nombre)) > 0),
  categoria text,
  niveles_descriptos jsonb not null default '{}' check (jsonb_typeof(niveles_descriptos) = 'object'),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (id, organizacion_id)
);
create unique index competencias_nombre on public.competencias (organizacion_id, lower(nombre)) where activo;

create table public.puesto_competencias (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  puesto_id uuid not null,
  competencia_id uuid not null,
  nivel_requerido smallint not null check (nivel_requerido between 1 and 4),
  critica boolean not null default false,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (puesto_id, organizacion_id) references public.puestos (id, organizacion_id),
  foreign key (competencia_id, organizacion_id) references public.competencias (id, organizacion_id)
);
create unique index puesto_competencias_unica on public.puesto_competencias (puesto_id, competencia_id) where activo;

create table public.catalogo_servicios (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  nombre text not null check (length(trim(nombre)) > 0),
  canal text,                        -- catálogo canal
  horario text,
  descripcion text,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id)
);
create index on public.catalogo_servicios (servicio_id) where activo;

create table public.plan_transicion (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  titulo text not null check (length(trim(titulo)) > 0),
  descripcion text,
  responsable_id uuid references public.usuarios (id),
  fecha_limite date,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_curso','hecha')),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (organizacion_id, codigo)
);
create index on public.plan_transicion (servicio_id) where activo;

-- Mapeo de la dotación exigida (D-019).
alter table public.requisitos_dotacion add column puesto_id uuid;
alter table public.requisitos_dotacion add column turno_id uuid;
alter table public.requisitos_dotacion
  add foreign key (puesto_id, organizacion_id) references public.puestos (id, organizacion_id);
alter table public.requisitos_dotacion
  add foreign key (turno_id, servicio_id) references public.turnos (id, servicio_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.turnos enable row level security;
alter table public.puestos enable row level security;
alter table public.competencias enable row level security;
alter table public.puesto_competencias enable row level security;
alter table public.catalogo_servicios enable row level security;
alter table public.plan_transicion enable row level security;

-- ---------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------

-- ¿Tengo el verbo en el módulo en toda la organización o en alguno de sus servicios?
-- Para los catálogos de la organización que usan los servicios (puestos, competencias).
create function app.puede_en_algun_servicio(org uuid, modulo text, verbo char) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from app.mis_asignaciones() a
      join public.perfil_permisos p
        on p.organizacion_id = a.organizacion_id and p.perfil = a.perfil and p.activo
     where a.organizacion_id = org
       and p.modulo = puede_en_algun_servicio.modulo
       and app.verbo_cubre(p.verbo, puede_en_algun_servicio.verbo))
$$;

-- ¿El nivel 2 del servicio se puede editar? Devuelve el motivo si no.
create function app.motivo_nivel2_bloqueado(servicio uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when s.estado in ('borrador', 'definicion_revision') then 'Falta aprobar la definición del servicio'
    when s.estado = 'finalizado' then 'El servicio está finalizado'
    when exists (select 1 from public.aprobaciones a
                  where a.servicio_id = s.id and a.compuerta = 'N2' and a.resultado = 'pendiente')
      then 'La construcción está en revisión: esperá la decisión de Dirección'
  end
  from public.servicios s where s.id = servicio
$$;

create function app.proteger_nivel2() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  motivo text;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  -- Los indicadores que nacen de un ANS los crea app.generar_indicador (security definer);
  -- por la API solo se crean indicadores manuales (política crear).
  -- (IF anidados: PL/pgSQL no corta la evaluación y las otras tablas no tienen ans_id.)
  if tg_table_name = 'indicadores' and tg_op = 'INSERT' then
    if new.ans_id is not null then
      return new;
    end if;
  end if;

  if not app.puede(new.organizacion_id, new.servicio_id, 'nivel2', 'G') then
    raise exception 'No podés editar la construcción de este servicio' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and (new.organizacion_id <> old.organizacion_id or new.servicio_id <> old.servicio_id) then
    raise exception 'Un registro no cambia de servicio' using errcode = 'P0001';
  end if;

  if tg_table_name = 'indicadores' and tg_op = 'UPDATE' then
    if new.ans_id is distinct from old.ans_id or new.codigo <> old.codigo then
      raise exception 'El origen y el código del indicador no cambian' using errcode = 'P0001';
    end if;
    if old.ans_id is not null and (new.meta is distinct from old.meta
                                   or new.sentido is distinct from old.sentido
                                   or new.unidad is distinct from old.unidad) then
      raise exception 'Meta, sentido y unidad vienen del ANS del contrato: se cambian con una adenda'
        using errcode = 'P0001';
    end if;
  end if;

  motivo := app.motivo_nivel2_bloqueado(new.servicio_id);
  if motivo is not null then
    raise exception '%', motivo using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Reglas de edición de la definición (D-013, D-014) + mapeo de dotación en el nivel 2
-- (D-019): cambiar solo puesto_id y turno_id de un requisito de dotación lo hace quien
-- gestiona el nivel 2, aunque la fila esté congelada.
create or replace function app.proteger_definicion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  estado_srv text;
  es_adenda boolean;
  vigencia date;
  motivo text;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;

  if tg_table_name = 'requisitos_dotacion' and tg_op = 'UPDATE'
     and (to_jsonb(new) - 'puesto_id' - 'turno_id' - 'actualizado_en')
       = (to_jsonb(old) - 'puesto_id' - 'turno_id' - 'actualizado_en') then
    if not app.puede(new.organizacion_id, new.servicio_id, 'nivel2', 'G') then
      raise exception 'No podés mapear la dotación de este servicio' using errcode = '42501';
    end if;
    motivo := app.motivo_nivel2_bloqueado(new.servicio_id);
    if motivo is not null then
      raise exception '%', motivo using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- El permiso va primero: a quien no gestiona el nivel 1 no se le cuenta el estado.
  if not app.puede(new.organizacion_id, new.servicio_id, 'nivel1', 'G') then
    raise exception 'No podés editar la definición de este servicio' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' and new.congelado then
    raise exception 'Un registro nuevo no nace aprobado' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' then
    if old.congelado then
      raise exception 'Esto ya lo aprobó Dirección: los cambios entran con una adenda' using errcode = 'P0001';
    end if;
    if new.congelado then
      raise exception 'Solo la aprobación de la compuerta N1 congela la definición' using errcode = 'P0001';
    end if;
  end if;

  select s.estado into estado_srv from public.servicios s where s.id = new.servicio_id;

  if estado_srv = 'borrador' then
    return new;
  elsif estado_srv = 'definicion_revision' then
    raise exception 'La definición está en revisión: esperá la decisión de Dirección' using errcode = 'P0001';
  elsif estado_srv = 'finalizado' then
    raise exception 'El servicio está finalizado' using errcode = 'P0001';
  end if;

  -- Servicio con N1 aprobada: solo filas de una adenda.
  case tg_table_name
    when 'documentos_contractuales' then
      es_adenda := new.tipo_doc = 'adenda';
      vigencia := new.vigencia_desde;
    when 'obligaciones' then
      es_adenda := app.documento_es_adenda(new.documento_id);
      vigencia := new.vigencia_desde;
    else
      select app.documento_es_adenda(o.documento_id) into es_adenda
        from public.obligaciones o where o.id = new.obligacion_id;
      vigencia := current_date;  -- la vigencia la lleva la obligación
  end case;

  if not coalesce(es_adenda, false) then
    raise exception 'La definición ya está aprobada: cargá una adenda para sumar cambios' using errcode = 'P0001';
  end if;
  if vigencia is null then
    raise exception 'Lo que trae una adenda necesita fecha de vigencia desde' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Tareas del plan de transición: Pendiente → En curso → Hecha (y se pueden reabrir).
-- La mueve quien gestiona el nivel 2 o su responsable.
create function app.tarea_transicion(tarea uuid, estado_nuevo text, comentario text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.plan_transicion;
  motivo text;
begin
  select * into t from public.plan_transicion where id = tarea and activo for update;
  if not found or not (app.puede(t.organizacion_id, t.servicio_id, 'nivel2', 'V')
                       or t.responsable_id = (select auth.uid())) then
    raise exception 'No encontramos la tarea' using errcode = 'P0002';
  end if;
  if not (app.puede(t.organizacion_id, t.servicio_id, 'nivel2', 'G')
          or t.responsable_id = (select auth.uid())) then
    raise exception 'Solo quien gestiona la construcción o el responsable mueven la tarea' using errcode = '42501';
  end if;
  if estado_nuevo not in ('pendiente', 'en_curso', 'hecha') then
    raise exception 'Estado de tarea desconocido: %', estado_nuevo using errcode = '22023';
  end if;
  if estado_nuevo = t.estado then
    raise exception 'La tarea ya está en ese estado' using errcode = 'P0001';
  end if;
  motivo := app.motivo_nivel2_bloqueado(t.servicio_id);
  if motivo is not null then
    raise exception '%', motivo using errcode = 'P0001';
  end if;

  perform set_config('app.en_transicion', 'on', true);
  update public.plan_transicion set estado = estado_nuevo where id = t.id;
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(t.organizacion_id, t.servicio_id, 'nivel2', 'plan_transicion', t.id,
    'transicion', t.estado, estado_nuevo,
    case when comentario is null then '{}'::jsonb else jsonb_build_object('comentario', comentario) end);
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tocar before update on public.turnos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.puestos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.competencias for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.puesto_competencias for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.catalogo_servicios for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.plan_transicion for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.turnos for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.puestos for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.competencias for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.puesto_competencias for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.catalogo_servicios for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.plan_transicion for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.indicadores for each row execute function app.completar_creado_por();

create trigger codigo before insert on public.plan_transicion for each row execute function app.asignar_codigo('TRA');

create trigger proteger before insert or update on public.turnos
  for each row execute function app.proteger_nivel2();
create trigger proteger before insert or update on public.catalogo_servicios
  for each row execute function app.proteger_nivel2();
create trigger proteger before insert or update on public.plan_transicion
  for each row execute function app.proteger_nivel2();
create trigger proteger before insert or update on public.indicadores
  for each row execute function app.proteger_nivel2();

create trigger estado before insert or update on public.plan_transicion
  for each row execute function app.proteger_estado('pendiente');

create trigger historial after insert or update on public.turnos
  for each row execute function app.historial_alta_cambio('nivel2');
create trigger historial after insert or update on public.puestos
  for each row execute function app.historial_alta_cambio('nivel2');
create trigger historial after insert or update on public.competencias
  for each row execute function app.historial_alta_cambio('nivel2');
create trigger historial after insert or update on public.puesto_competencias
  for each row execute function app.historial_alta_cambio('nivel2');
create trigger historial after insert or update on public.catalogo_servicios
  for each row execute function app.historial_alta_cambio('nivel2');
-- Los cambios de estado de las tareas los registra app.tarea_transicion.
create trigger historial_alta after insert on public.plan_transicion
  for each row execute function app.historial_alta_cambio('nivel2');
create trigger historial_cambio after update on public.plan_transicion
  for each row when (new.estado is not distinct from old.estado)
  execute function app.historial_alta_cambio('nivel2');
-- Los indicadores generados ya registran su alta en app.generar_indicador.
create trigger historial_alta after insert on public.indicadores
  for each row when (new.ans_id is null) execute function app.historial_alta_cambio('nivel2');
create trigger historial_cambio after update on public.indicadores
  for each row execute function app.historial_alta_cambio('nivel2');

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

create policy ver on public.turnos for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'V')
         or servicio_id in (select app.servicios_visibles()));
create policy crear on public.turnos for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));
create policy editar on public.turnos for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

create policy ver on public.puestos for select to authenticated
  using (app.es_miembro(organizacion_id));
create policy crear on public.puestos for insert to authenticated
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));
create policy editar on public.puestos for update to authenticated
  using (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'))
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));

create policy ver on public.competencias for select to authenticated
  using (app.es_miembro(organizacion_id));
create policy crear on public.competencias for insert to authenticated
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));
create policy editar on public.competencias for update to authenticated
  using (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'))
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));

create policy ver on public.puesto_competencias for select to authenticated
  using (app.es_miembro(organizacion_id));
create policy crear on public.puesto_competencias for insert to authenticated
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));
create policy editar on public.puesto_competencias for update to authenticated
  using (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'))
  with check (app.puede_en_algun_servicio(organizacion_id, 'nivel2', 'G'));

create policy ver on public.catalogo_servicios for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'V'));
create policy crear on public.catalogo_servicios for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));
create policy editar on public.catalogo_servicios for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

create policy ver on public.plan_transicion for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'V')
         or responsable_id = (select auth.uid()));
create policy crear on public.plan_transicion for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));
create policy editar on public.plan_transicion for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

-- Indicadores: se crean a mano (sin ANS) y se editan con el nivel 2.
create policy crear on public.indicadores for insert to authenticated
  with check (ans_id is null and app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));
create policy editar on public.indicadores for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

-- Mapeo de dotación (D-019): quien gestiona el nivel 2 actualiza requisitos_dotacion; el
-- trigger app.proteger_definicion limita el cambio a puesto_id y turno_id.
create policy mapear on public.requisitos_dotacion for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel2', 'G'));

revoke all on public.turnos, public.puestos, public.competencias, public.puesto_competencias,
  public.catalogo_servicios, public.plan_transicion from anon;
revoke delete, truncate on public.turnos, public.puestos, public.competencias,
  public.puesto_competencias, public.catalogo_servicios, public.plan_transicion from authenticated;
grant insert, update on public.indicadores to authenticated;

revoke execute on all functions in schema app from public;
grant execute on function app.puede_en_algun_servicio(uuid, text, char) to authenticated;
grant execute on function app.motivo_nivel2_bloqueado(uuid) to authenticated;
grant execute on function app.tarea_transicion(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Catálogo por defecto de canales (plantilla + organizaciones existentes)
-- ---------------------------------------------------------------------------

insert into public.catalogos (organizacion_id, catalogo, valor, orden) values
  (null, 'canal', 'Teléfono', 1),
  (null, 'canal', 'Correo', 2),
  (null, 'canal', 'Portal de autogestión', 3),
  (null, 'canal', 'Chat', 4),
  (null, 'canal', 'Presencial', 5)
on conflict (organizacion_id, catalogo, valor) do nothing;

select set_config('app.sin_auditoria', 'on', true);
insert into public.catalogos (organizacion_id, catalogo, valor, orden, color)
select o.id, c.catalogo, c.valor, c.orden, c.color
  from public.organizaciones o
  cross join public.catalogos c
 where c.organizacion_id is null and c.catalogo = 'canal'
on conflict (organizacion_id, catalogo, valor) do nothing;
select set_config('app.sin_auditoria', '', true);
