-- Etapa 1 · Invitaciones con tabla propia y enlace (D-008).
-- El token se devuelve una sola vez a quien invita; en la base queda solo su hash.
-- El correo de la invitación sale desde la Etapa 4; mientras, se copia el enlace.

-- ---------------------------------------------------------------------------
-- Regla de delegación compartida por asignar, revocar e invitar (PLAN §6)
-- ---------------------------------------------------------------------------

-- ¿El usuario actual puede asignar <perfil> en ese alcance?
-- Admin cuenta (C en organización): cualquier perfil. Operador de AlDía: solo admin_cuenta
-- (primer administrador de una organización nueva). El resto: con una asignación vigente que
-- cubra el alcance y un perfil de la misma capa o superior; agente, cliente, auditor y
-- administración no asignan.
create function app.puede_asignar(org uuid, perfil text, servicio uuid, equipo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select perfil = any (app.perfiles()) and (
    app.puede(org, null, 'organizacion', 'C')
    or (perfil = 'admin_cuenta' and app.es_operador())
    or exists (
      select 1 from app.mis_asignaciones() a
       where a.organizacion_id = org
         and app.capa_perfil(a.perfil) <= app.capa_perfil(puede_asignar.perfil)
         and a.perfil not in ('agente', 'cliente', 'auditor', 'administracion')
         and (a.servicio_id is null or a.servicio_id = servicio)
         and (a.equipo_id is null or a.equipo_id = equipo)))
$$;

create or replace function app.asignar(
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
  if not app.puede_asignar(org, asignar.perfil, servicio, equipo) then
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

create or replace function app.revocar_asignacion(asignacion uuid, motivo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.asignaciones;
begin
  select * into a from public.asignaciones where id = asignacion and activo;
  if not found then
    raise exception 'La asignación no existe o ya está dada de baja' using errcode = 'P0002';
  end if;
  if not app.puede_asignar(a.organizacion_id, a.perfil, a.servicio_id, a.equipo_id) then
    raise exception 'No podés dar de baja esta asignación' using errcode = '42501';
  end if;

  update public.asignaciones
     set activo = false, hasta = least(coalesce(hasta, current_date), current_date)
   where id = asignacion;

  perform app.registrar_historial(a.organizacion_id, a.servicio_id, 'organizacion', 'asignaciones',
    asignacion, 'baja', null, null, jsonb_build_object('motivo', motivo));
end $$;

-- ---------------------------------------------------------------------------
-- Tabla
-- ---------------------------------------------------------------------------

create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones (id),
  correo text not null check (correo = lower(trim(correo)) and correo like '%_@_%'),
  perfil text not null check (perfil = any (app.perfiles())),
  servicio_id uuid,
  equipo_id uuid,
  desde date not null default current_date,
  hasta date,
  token_hash text not null unique,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'revocada')),
  vence_en timestamptz not null default now() + interval '7 days',
  invitado_por uuid references public.usuarios (id),
  aceptada_por uuid references public.usuarios (id),
  aceptada_en timestamptz,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (servicio_id, organizacion_id) references public.servicios (id, organizacion_id),
  foreign key (equipo_id, servicio_id) references public.equipos (id, servicio_id),
  check (equipo_id is null or servicio_id is not null),
  check (hasta is null or hasta >= desde),
  check (perfil <> 'auditor' or hasta is not null)
);
create index on public.invitaciones (organizacion_id, estado);
create index on public.invitaciones (correo) where estado = 'pendiente';

alter table public.invitaciones enable row level security;

create trigger tocar before update on public.invitaciones
  for each row execute function app.tocar_actualizado();
create trigger estado before insert or update on public.invitaciones
  for each row execute function app.proteger_estado('pendiente');

-- Se ven con permiso de ver la organización, o si las mandaste vos. El token_hash no
-- sirve para aceptar (hace falta el token). Altas y cambios solo por funciones.
create policy ver on public.invitaciones for select to authenticated
  using (invitado_por = (select auth.uid()) or app.puede(organizacion_id, null, 'organizacion', 'V'));

revoke insert, update, delete, truncate on public.invitaciones from anon, authenticated;
revoke all on public.invitaciones from anon;

-- ---------------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------------

create function app.hash_token(token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;

create function app.nuevo_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
$$;

-- Crea una invitación y devuelve el token (única vez que se ve).
create function app.invitar(
  correo text, perfil text, org uuid,
  servicio uuid default null, equipo uuid default null,
  desde date default current_date, hasta date default null
) returns table (invitacion_id uuid, token text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare
  t text := app.nuevo_token();
  nueva uuid;
begin
  if not app.puede_asignar(org, perfil, servicio, equipo) then
    raise exception 'No podés invitar con el perfil % en ese alcance', perfil using errcode = '42501';
  end if;

  insert into public.invitaciones (organizacion_id, correo, perfil, servicio_id, equipo_id,
                                   desde, hasta, token_hash, invitado_por)
  values (org, lower(trim(correo)), perfil, servicio, equipo, desde, hasta,
          app.hash_token(t), (select auth.uid()))
  returning id into nueva;

  perform app.registrar_historial(org, servicio, 'organizacion', 'invitaciones', nueva, 'alta',
    null, 'pendiente', jsonb_build_object('correo', lower(trim(correo)), 'perfil', perfil));

  return query select nueva, t;
end $$;

-- Genera un token nuevo (el anterior deja de servir) y extiende el vencimiento.
create function app.regenerar_invitacion(invitacion uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  i public.invitaciones;
  t text := app.nuevo_token();
begin
  select * into i from public.invitaciones where id = invitacion;
  if not found or i.estado <> 'pendiente' then
    raise exception 'La invitación no existe o ya no está pendiente' using errcode = 'P0002';
  end if;
  if not (i.invitado_por = (select auth.uid())
          or app.puede_asignar(i.organizacion_id, i.perfil, i.servicio_id, i.equipo_id)) then
    raise exception 'No podés regenerar esta invitación' using errcode = '42501';
  end if;

  update public.invitaciones
     set token_hash = app.hash_token(t), vence_en = now() + interval '7 days'
   where id = invitacion;

  perform app.registrar_historial(i.organizacion_id, i.servicio_id, 'organizacion', 'invitaciones',
    invitacion, 'regenerar');
  return t;
end $$;

create function app.revocar_invitacion(invitacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones;
begin
  select * into i from public.invitaciones where id = invitacion;
  if not found or i.estado <> 'pendiente' then
    raise exception 'La invitación no existe o ya no está pendiente' using errcode = 'P0002';
  end if;
  if not (i.invitado_por = (select auth.uid())
          or app.puede_asignar(i.organizacion_id, i.perfil, i.servicio_id, i.equipo_id)) then
    raise exception 'No podés revocar esta invitación' using errcode = '42501';
  end if;

  perform set_config('app.en_transicion', 'on', true);
  update public.invitaciones set estado = 'revocada' where id = invitacion;
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(i.organizacion_id, i.servicio_id, 'organizacion', 'invitaciones',
    invitacion, 'revocar', 'pendiente', 'revocada');
end $$;

-- Datos mínimos para la pantalla de invitación, antes de ingresar (anon).
create function app.ver_invitacion(token text)
returns table (organizacion text, correo text, perfil text, vigente boolean)
language sql stable security definer set search_path = '' as $$
  select o.nombre, i.correo, i.perfil,
         i.estado = 'pendiente' and i.vence_en > now() and i.activo
    from public.invitaciones i
    join public.organizaciones o on o.id = i.organizacion_id and o.activo
   where i.token_hash = app.hash_token(token)
$$;

-- La persona ya registrada (con el mismo correo, confirmado) acepta la invitación:
-- se crea o reactiva la membresía y se crea la asignación.
create function app.aceptar_invitacion(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  i public.invitaciones;
  yo uuid := (select auth.uid());
  mi_correo text;
  asig uuid;
begin
  if yo is null then
    raise exception 'Tenés que ingresar para aceptar la invitación' using errcode = '42501';
  end if;

  select * into i from public.invitaciones
   where token_hash = app.hash_token(token) for update;
  if not found then
    raise exception 'La invitación no existe' using errcode = 'P0002';
  end if;
  if i.estado <> 'pendiente' or not i.activo then
    raise exception 'La invitación ya no está pendiente' using errcode = 'P0001';
  end if;
  if i.vence_en <= now() then
    raise exception 'La invitación venció' using errcode = 'P0001';
  end if;

  select lower(u.email) into mi_correo from auth.users u
   where u.id = yo and u.email_confirmed_at is not null;
  if mi_correo is distinct from i.correo then
    raise exception 'La invitación es para otro correo' using errcode = '42501';
  end if;

  insert into public.membresias (usuario_id, organizacion_id, creado_por)
  values (yo, i.organizacion_id, i.invitado_por)
  on conflict (usuario_id, organizacion_id) do update set activo = true;

  insert into public.asignaciones (usuario_id, perfil, organizacion_id, servicio_id, equipo_id,
                                   desde, hasta, creado_por)
  values (yo, i.perfil, i.organizacion_id, i.servicio_id, i.equipo_id,
          greatest(i.desde, current_date), i.hasta, i.invitado_por)
  returning id into asig;

  perform set_config('app.en_transicion', 'on', true);
  update public.invitaciones
     set estado = 'aceptada', aceptada_por = yo, aceptada_en = now()
   where id = i.id;
  perform set_config('app.en_transicion', '', true);

  perform app.registrar_historial(i.organizacion_id, i.servicio_id, 'organizacion', 'invitaciones',
    i.id, 'aceptar', 'pendiente', 'aceptada', jsonb_build_object('asignacion_id', asig));
  return asig;
end $$;

revoke execute on all functions in schema app from public;
grant execute on function
  app.puede_asignar(uuid, text, uuid, uuid),
  app.invitar(text, text, uuid, uuid, uuid, date, date),
  app.regenerar_invitacion(uuid),
  app.revocar_invitacion(uuid),
  app.aceptar_invitacion(text)
to authenticated;
grant usage on schema app to anon;
grant execute on function app.ver_invitacion(text) to anon, authenticated;
