-- Etapa 1 · Normas y requisitos (PLAN §5.2). Catálogos globales de solo lectura para las
-- organizaciones; las normas aplicables, las exclusiones y las evidencias son por servicio.

create table public.normas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  version text not null,
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.requisitos (
  id uuid primary key default gen_random_uuid(),
  norma_id uuid not null references public.normas (id),
  clausula text not null,
  titulo text not null,
  resumen text not null,             -- redacción propia; nunca el texto de la norma
  evidencia_esperada text,
  orden int not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (norma_id, clausula)
);
create index on public.requisitos (norma_id, orden);

create table public.servicio_normas (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  norma_id uuid not null references public.normas (id),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (servicio_id, norma_id)
);

create table public.requisito_aplicabilidad (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null,
  servicio_id uuid not null,
  requisito_id uuid not null references public.requisitos (id),
  aplica boolean not null default true,
  justificacion text,
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique (servicio_id, requisito_id),
  check (aplica or length(trim(coalesce(justificacion, ''))) > 0)
);

-- Vínculo de cualquier registro con requisitos de una o varias normas (PLAN §4.4).
create table public.evidencias_requisito (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  servicio_id uuid,
  entidad text not null,
  ref_id uuid not null,
  requisito_id uuid not null references public.requisitos (id),
  activo boolean not null default true,
  creado_por uuid references public.usuarios (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  unique nulls not distinct (entidad, ref_id, requisito_id, servicio_id)
);
create index on public.evidencias_requisito (requisito_id, servicio_id) where activo;
create index on public.evidencias_requisito (entidad, ref_id);

alter table public.normas enable row level security;
alter table public.requisitos enable row level security;
alter table public.servicio_normas enable row level security;
alter table public.requisito_aplicabilidad enable row level security;
alter table public.evidencias_requisito enable row level security;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tocar before update on public.normas for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.requisitos for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.servicio_normas for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.requisito_aplicabilidad for each row execute function app.tocar_actualizado();
create trigger tocar before update on public.evidencias_requisito for each row execute function app.tocar_actualizado();

create trigger creado_por before insert on public.servicio_normas for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.requisito_aplicabilidad for each row execute function app.completar_creado_por();
create trigger creado_por before insert on public.evidencias_requisito for each row execute function app.completar_creado_por();

create trigger auditar after insert or update on public.servicio_normas
  for each row execute function app.auditar_config();
create trigger auditar after insert or update on public.requisito_aplicabilidad
  for each row execute function app.auditar_config();

-- Una exclusión solo vale para un requisito de una norma que el servicio aplica.
create function app.validar_aplicabilidad() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.servicio_normas sn
      join public.requisitos r on r.norma_id = sn.norma_id
     where sn.servicio_id = new.servicio_id and sn.activo and r.id = new.requisito_id) then
    raise exception 'El requisito no pertenece a una norma que aplique el servicio' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger validar before insert or update on public.requisito_aplicabilidad
  for each row execute function app.validar_aplicabilidad();

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

-- Catálogos globales: los lee cualquier persona autenticada; se cargan por migración.
create policy ver on public.normas for select to authenticated using (true);
create policy ver on public.requisitos for select to authenticated using (true);
revoke insert, update, delete, truncate on public.normas, public.requisitos from anon, authenticated;

-- Normas y exclusiones del servicio: se ven con el servicio; las configuran PM y Dueño del SGC
-- (C en configuración del servicio).
create policy ver on public.servicio_normas for select to authenticated
  using (servicio_id in (select app.servicios_visibles()));
create policy crear on public.servicio_normas for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'));
create policy editar on public.servicio_normas for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'))
  with check (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'));

create policy ver on public.requisito_aplicabilidad for select to authenticated
  using (servicio_id in (select app.servicios_visibles()));
create policy crear on public.requisito_aplicabilidad for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'));
create policy editar on public.requisito_aplicabilidad for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'))
  with check (app.puede(organizacion_id, servicio_id, 'config_servicio', 'C'));

-- Evidencias: se ven con el tablero del SGC. Las vinculan a mano quienes configuran el
-- tablero (Dueño del SGC); los módulos de las etapas siguientes las crean desde sus funciones.
create policy ver on public.evidencias_requisito for select to authenticated
  using (app.puede(organizacion_id, servicio_id, 'sgc', 'V'));
create policy crear on public.evidencias_requisito for insert to authenticated
  with check (app.puede(organizacion_id, servicio_id, 'sgc', 'C'));
create policy editar on public.evidencias_requisito for update to authenticated
  using (app.puede(organizacion_id, servicio_id, 'sgc', 'C'))
  with check (app.puede(organizacion_id, servicio_id, 'sgc', 'C'));

revoke all on public.normas, public.requisitos, public.servicio_normas,
  public.requisito_aplicabilidad, public.evidencias_requisito from anon;
revoke execute on all functions in schema app from public;
