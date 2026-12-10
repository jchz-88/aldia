-- Etapa 2 · Nivel 1 · Definición del servicio (PLAN §5.3) e indicadores (§5.4, adelantados
-- por D-012). Documentos contractuales, obligaciones, ANS, dotación exigida, aprobaciones
-- de compuertas e indicadores.
--
-- Reglas de edición (D-013 y D-014), en el trigger app.proteger_definicion:
--   · En «Borrador» la definición se edita libremente (quien gestiona el nivel 1).
--   · En «Definición en revisión» no se toca: Dirección aprueba u observa.
--   · Aprobada N1, lo cargado queda congelado (congelado = true). Solo se agregan o editan
--     filas de una adenda: documento tipo adenda y sus obligaciones, ANS y dotación.
--   · Un servicio finalizado no se edita.
-- Los archivos de los documentos van al bucket «adjuntos» (modulo nivel1, entidad
-- documentos_contractuales), por eso la tabla no tiene ruta_storage.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.documentos_contractuales (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  tipo_doc text not null check (tipo_doc in ('pliego','contrato','anexo','adenda','otro')),
  titulo text not null check (length(trim(titulo)) > 0),
  numero text,
  version text,
  fecha date,
  vigencia_desde date,
  vigencia_hasta date,
  descripcion text,
  congelado boolean not null default false,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (id, servicio_id, organizacion_id),
  check (vigencia_hasta is null or vigencia_desde is null or vigencia_hasta >= vigencia_desde)
);
create index on public.documentos_contractuales (servicio_id) where activo;

create table public.obligaciones (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  documento_id uuid,
  tipo_obligacion text not null check (tipo_obligacion in (
    'ans','dotacion','certificacion','horario','canal','entregable','penalidad','otro')),
  descripcion text not null check (length(trim(descripcion)) > 0),
  referencia text,                 -- dónde lo dice el documento (cláusula, página)
  vigencia_desde date,
  vigencia_hasta date,
  frecuencia text,
  responsable_id uuid references public.usuarios (id),
  congelado boolean not null default false,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  foreign key (documento_id, servicio_id, organizacion_id)
    references public.documentos_contractuales (id, servicio_id, organizacion_id),
  unique (organizacion_id, codigo),
  unique (id, servicio_id, organizacion_id),
  check (vigencia_hasta is null or vigencia_desde is null or vigencia_hasta >= vigencia_desde)
);
create index on public.obligaciones (servicio_id) where activo;

create table public.ans (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  obligacion_id uuid not null,
  nombre text not null check (length(trim(nombre)) > 0),
  metrica text not null check (length(trim(metrica)) > 0),   -- catálogo metrica_ans
  prioridad text,                                             -- catálogo prioridad
  meta numeric not null,
  sentido text not null check (sentido in ('mayor_igual','menor_igual')),
  unidad text not null check (length(trim(unidad)) > 0),
  ventana text not null default 'mensual' check (ventana in ('diaria','semanal','mensual','trimestral')),
  regla_penalidad text,            -- texto del contrato; AlDía no calcula montos
  congelado boolean not null default false,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (obligacion_id, servicio_id, organizacion_id)
    references public.obligaciones (id, servicio_id, organizacion_id),
  unique (organizacion_id, codigo),
  unique (id, servicio_id, organizacion_id)
);
create index on public.ans (servicio_id) where activo;

create table public.requisitos_dotacion (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  obligacion_id uuid not null,
  puesto_nombre text not null check (length(trim(puesto_nombre)) > 0),
  cantidad int not null check (cantidad > 0),
  turno text,
  certificacion_exigida text,
  congelado boolean not null default false,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (obligacion_id, servicio_id, organizacion_id)
    references public.obligaciones (id, servicio_id, organizacion_id)
);
create index on public.requisitos_dotacion (servicio_id) where activo;

-- Compuertas entre niveles. Solo las escribe app.servicio_transicion: una fila por pedido,
-- que se cierra con el resultado (aprobada u observada).
create table public.aprobaciones (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  compuerta text not null check (compuerta in ('N1','N2','N3')),
  resultado text not null default 'pendiente' check (resultado in ('pendiente','aprobada','observada')),
  solicitado_por uuid references public.usuarios (id),
  solicitado_en timestamptz not null default now(),
  comentario_solicitud text,
  resuelto_por uuid references public.usuarios (id),
  resuelto_en timestamptz,
  comentario text,
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  check ((resultado = 'pendiente') = (resuelto_en is null)),
  check (resultado <> 'observada' or length(trim(coalesce(comentario, ''))) > 0)
);
create unique index aprobaciones_una_pendiente on public.aprobaciones (servicio_id, compuerta)
  where resultado = 'pendiente';

-- Fichas de indicador (PLAN §5.4). Nacen de los ANS al aprobar N1 (D-012) o al cargar el
-- ANS de una adenda; se editan en el nivel 2 (Etapa 3).
create table public.indicadores (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  codigo text not null default '',
  ans_id uuid,
  nombre text not null check (length(trim(nombre)) > 0),
  formula text,
  unidad text,
  frecuencia text check (frecuencia is null or frecuencia in ('diaria','semanal','mensual','trimestral')),
  meta numeric,
  sentido text check (sentido is null or sentido in ('mayor_igual','menor_igual')),
  umbral_alerta numeric,
  fuente text not null default 'importacion' check (fuente in ('importacion','manual')),
  responsable_id uuid references public.usuarios (id),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  foreign key (ans_id, servicio_id, organizacion_id) references public.ans (id, servicio_id, organizacion_id),
  unique (organizacion_id, codigo)
);
create unique index indicadores_un_ans on public.indicadores (ans_id) where activo and ans_id is not null;
create index on public.indicadores (servicio_id) where activo;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.documentos_contractuales enable row level security;
alter table public.obligaciones enable row level security;
alter table public.ans enable row level security;
alter table public.requisitos_dotacion enable row level security;
alter table public.aprobaciones enable row level security;
alter table public.indicadores enable row level security;

-- ---------------------------------------------------------------------------
-- Reglas de edición de la definición (D-013, D-014)
-- ---------------------------------------------------------------------------

-- ¿El documento es una adenda? (nulo = sin documento).
create function app.documento_es_adenda(documento uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select d.tipo_doc = 'adenda' from public.documentos_contractuales d where d.id = documento), false)
$$;

create function app.proteger_definicion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  estado_srv text;
  es_adenda boolean;
  vigencia date;
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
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

-- ---------------------------------------------------------------------------
-- Indicadores desde los ANS (D-012)
-- ---------------------------------------------------------------------------

create function app.generar_indicador(ans_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  a public.ans;
  responsable uuid;
  nuevo uuid;
begin
  select * into a from public.ans where id = ans_id and activo;
  if not found then return null; end if;
  if exists (select 1 from public.indicadores i where i.ans_id = a.id and i.activo) then
    return null;
  end if;
  select o.responsable_id into responsable from public.obligaciones o where o.id = a.obligacion_id;

  insert into public.indicadores (organizacion_id, servicio_id, ans_id, nombre, formula, unidad,
                                  frecuencia, meta, sentido, fuente, responsable_id, creado_por)
  values (a.organizacion_id, a.servicio_id, a.id, a.nombre, a.metrica, a.unidad,
          a.ventana, a.meta, a.sentido,
          case when a.metrica ilike '%satisfacci%' then 'manual' else 'importacion' end,
          responsable, (select auth.uid()))
  returning id into nuevo;

  perform app.registrar_historial(a.organizacion_id, a.servicio_id, 'nivel2', 'indicadores', nuevo,
    'alta', null, null, jsonb_build_object('origen', 'ans', 'ans_id', a.id));
  return nuevo;
end $$;

-- El ANS de una adenda (servicio ya aprobado) genera su indicador en el momento.
create function app.indicador_de_adenda() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.servicios s
              where s.id = new.servicio_id
                and s.estado not in ('borrador', 'definicion_revision', 'finalizado')) then
    perform app.generar_indicador(new.id);
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tocar before update on public.documentos_contractuales for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.obligaciones for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.ans for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.requisitos_dotacion for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.indicadores for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.documentos_contractuales for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.obligaciones for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.ans for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.requisitos_dotacion for each row execute function app.completar_creado_por();

create trigger codigo before insert on public.obligaciones for each row execute function app.asignar_codigo('OBL');
create trigger codigo before insert on public.ans for each row execute function app.asignar_codigo('ANS');
create trigger codigo before insert on public.indicadores for each row execute function app.asignar_codigo('IND');

create trigger proteger before insert or update on public.documentos_contractuales
  for each row execute function app.proteger_definicion();
create trigger proteger before insert or update on public.obligaciones
  for each row execute function app.proteger_definicion();
create trigger proteger before insert or update on public.ans
  for each row execute function app.proteger_definicion();
create trigger proteger before insert or update on public.requisitos_dotacion
  for each row execute function app.proteger_definicion();

create trigger indicador_adenda after insert on public.ans
  for each row execute function app.indicador_de_adenda();

-- El congelamiento de N1 no suma una «edición» por fila: lo registra la transición.
create trigger historial_alta after insert on public.documentos_contractuales
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial_cambio after update on public.documentos_contractuales
  for each row when (old.congelado = new.congelado) execute function app.historial_alta_cambio('nivel1');
create trigger historial_alta after insert on public.obligaciones
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial_cambio after update on public.obligaciones
  for each row when (old.congelado = new.congelado) execute function app.historial_alta_cambio('nivel1');
create trigger historial_alta after insert on public.ans
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial_cambio after update on public.ans
  for each row when (old.congelado = new.congelado) execute function app.historial_alta_cambio('nivel1');
create trigger historial_alta after insert on public.requisitos_dotacion
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial_cambio after update on public.requisitos_dotacion
  for each row when (old.congelado = new.congelado) execute function app.historial_alta_cambio('nivel1');

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

-- Definición: la ve quien ve el nivel 1 del servicio y la carga quien lo gestiona
-- (Administración en la plantilla). Sin delete: baja lógica.
create policy ver on public.documentos_contractuales for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'V'));
create policy crear on public.documentos_contractuales for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));
create policy editar on public.documentos_contractuales for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));

create policy ver on public.obligaciones for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'V'));
create policy crear on public.obligaciones for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));
create policy editar on public.obligaciones for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));

create policy ver on public.ans for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'V'));
create policy crear on public.ans for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));
create policy editar on public.ans for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));

create policy ver on public.requisitos_dotacion for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'V'));
create policy crear on public.requisitos_dotacion for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));
create policy editar on public.requisitos_dotacion for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'))
  with check (app.puede(organizacion_id, servicio_id, 'nivel1', 'G'));

-- Aprobaciones: se ven con el nivel de la compuerta; se escriben solo con la función.
create policy ver on public.aprobaciones for select to authenticated
  using (app.puede(organizacion_id, servicio_id,
                   case compuerta when 'N1' then 'nivel1' when 'N2' then 'nivel2' else 'nivel3' end, 'V'));

-- Indicadores: se ven con el nivel 2. La edición llega en la Etapa 3.
create policy ver on public.indicadores for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'nivel2', 'V'));

-- Ficha del servicio: quien gestiona el nivel 1 también edita sus datos mientras está en
-- borrador (se suma a las políticas del núcleo).
create policy editar_definicion on public.servicios for update to authenticated
  using (estado = 'borrador' and app.puede(organizacion_id, id, 'nivel1', 'G'))
  with check (estado = 'borrador' and app.puede(organizacion_id, id, 'nivel1', 'G'));

revoke all on public.documentos_contractuales, public.obligaciones, public.ans,
  public.requisitos_dotacion, public.aprobaciones, public.indicadores from anon;
revoke insert, update, delete, truncate on public.aprobaciones, public.indicadores from authenticated;
revoke delete, truncate on public.documentos_contractuales, public.obligaciones, public.ans,
  public.requisitos_dotacion from authenticated;

revoke execute on all functions in schema app from public;
grant execute on function app.documento_es_adenda(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Catálogos por defecto del nivel 1 (plantilla + organizaciones existentes)
-- ---------------------------------------------------------------------------

insert into public.catalogos (organizacion_id, catalogo, valor, orden, color) values
  (null, 'metrica_ans', '% resueltos en plazo', 1, null),
  (null, 'metrica_ans', 'Tiempo de primera respuesta', 2, null),
  (null, 'metrica_ans', 'Tiempo de resolución', 3, null),
  (null, 'metrica_ans', '% resueltos en el primer contacto', 4, null),
  (null, 'metrica_ans', 'Satisfacción', 5, null),
  (null, 'metrica_ans', 'Tasa de abandono', 6, null),
  (null, 'prioridad', 'P1 · Crítica', 1, 'rojo'),
  (null, 'prioridad', 'P2 · Alta', 2, 'ambar'),
  (null, 'prioridad', 'P3 · Media', 3, 'azul'),
  (null, 'prioridad', 'P4 · Baja', 4, 'gris');

select set_config('app.sin_auditoria', 'on', true);
insert into public.catalogos (organizacion_id, catalogo, valor, orden, color)
select o.id, c.catalogo, c.valor, c.orden, c.color
  from public.organizaciones o
  cross join public.catalogos c
 where c.organizacion_id is null and c.catalogo in ('metrica_ans', 'prioridad')
on conflict (organizacion_id, catalogo, valor) do nothing;
select set_config('app.sin_auditoria', '', true);
