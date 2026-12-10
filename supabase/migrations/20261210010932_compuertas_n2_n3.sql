-- Etapa 3 · Compuertas N2 y N3, suspender, reanudar y finalizar (PLAN §7.1, D-015, D-016),
-- y revisión diaria de certificaciones y dotación con pg_cron (D-017).
--
--   En construcción → (pedir_n2: gestiona el nivel 2, checklist duro) N2 pendiente
--   N2 pendiente → Listo para operar          aprobar_n2 (aprueba el nivel 2: Dirección)
--   N2 pendiente → En construcción            observar_n2 (comentario obligatorio)
--   Listo para operar → En operación          habilitar_n3 (gestiona niveles 2 y 3: PM; checklist)
--   En operación → Suspendido                 suspender (aprueba el nivel 1: Dirección; comentario)
--   Suspendido → En operación                 reanudar (Dirección)
--   Listo / En operación / Suspendido → Finalizado   finalizar (Dirección; comentario)

-- ---------------------------------------------------------------------------
-- Dotación sin filtro (para funciones y la tarea diaria) y v_dotacion encima
-- ---------------------------------------------------------------------------

create function app.dotacion_servicio(servicio uuid)
returns table (organizacion_id uuid, servicio_id uuid, turno_id uuid, turno_nombre text,
               puesto_id uuid, puesto_nombre text, exigida int, "real" int, faltante int)
language sql stable security definer set search_path = '' as $$
  with req as (
    select r.organizacion_id, r.servicio_id, r.puesto_id, r.turno_id,
           min(r.puesto_nombre) as puesto_nombre, sum(r.cantidad)::int as exigida
      from public.requisitos_dotacion r
     where r.activo and r.servicio_id = dotacion_servicio.servicio
     group by r.organizacion_id, r.servicio_id, r.puesto_id, r.turno_id,
              case when r.puesto_id is null then r.id end
  ),
  rea as (
    select m.organizacion_id, m.servicio_id, m.puesto_id, e.turno_id, m.id
      from public.miembros m
      left join public.equipos e on e.id = m.equipo_id and e.activo
     where m.activo and m.servicio_id = dotacion_servicio.servicio
       and m.fecha_ingreso <= current_date
       and (m.fecha_egreso is null or m.fecha_egreso > current_date)
  ),
  filas as (
    select req.organizacion_id, req.servicio_id, req.puesto_id, req.turno_id, req.puesto_nombre, req.exigida,
           (select count(*)::int from rea
             where rea.puesto_id = req.puesto_id
               and (req.turno_id is null or rea.turno_id = req.turno_id)) as cuenta
      from req
    union all
    select rea.organizacion_id, rea.servicio_id, rea.puesto_id, rea.turno_id, null, 0, count(*)::int
      from rea
     where rea.puesto_id is null
        or not exists (select 1 from req
                        where req.puesto_id = rea.puesto_id
                          and (req.turno_id is null or req.turno_id is not distinct from rea.turno_id))
     group by rea.organizacion_id, rea.servicio_id, rea.puesto_id, rea.turno_id
  )
  select f.organizacion_id, f.servicio_id, f.turno_id, t.nombre,
         f.puesto_id, coalesce(p.nombre, f.puesto_nombre),
         f.exigida, f.cuenta, greatest(f.exigida - f.cuenta, 0)
    from filas f
    left join public.turnos t on t.id = f.turno_id
    left join public.puestos p on p.id = f.puesto_id
$$;

-- La dotación de un servicio para quien ve su nivel 3 (sin «lo propio»).
create function app.dotacion_visible(servicio uuid)
returns setof record
language sql stable security definer set search_path = '' as $$
  select d.* from public.servicios s, app.dotacion_servicio(s.id) d
   where s.id = servicio and app.ve_nivel3(s.organizacion_id, s.id, null)
$$;

drop view public.v_dotacion;
create view public.v_dotacion with (security_barrier = true) as
select d.*
  from public.servicios s
  cross join lateral app.dotacion_visible(s.id)
    as d (organizacion_id uuid, servicio_id uuid, turno_id uuid, turno_nombre text,
          puesto_id uuid, puesto_nombre text, exigida int, "real" int, faltante int);

revoke all on public.v_dotacion from anon;
grant select on public.v_dotacion to authenticated;

-- ---------------------------------------------------------------------------
-- Checklists de las compuertas (los usa la transición y la pantalla)
-- ---------------------------------------------------------------------------

-- D-015. Cada ítem: {clave, ok, detalle}. detalle explica lo que falta.
create function app.checklist_n2(servicio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.servicios;
  n_turnos int; n_equipos int; n_sin_mapear int; n_sin_resp int;
begin
  select * into s from public.servicios where id = servicio;
  if not found or not app.puede(s.organizacion_id, s.id, 'nivel2', 'V') then
    raise exception 'No encontramos el servicio' using errcode = 'P0002';
  end if;
  select count(*) into n_turnos from public.turnos t where t.servicio_id = s.id and t.activo;
  select count(*) into n_equipos from public.equipos e where e.servicio_id = s.id and e.activo;
  -- Si el pliego nombra un turno, se mapea; sin turno, cuenta para todo el servicio.
  select count(*) into n_sin_mapear from public.requisitos_dotacion r
   where r.servicio_id = s.id and r.activo
     and (r.puesto_id is null or (nullif(trim(r.turno), '') is not null and r.turno_id is null));
  select count(*) into n_sin_resp from public.indicadores i
   where i.servicio_id = s.id and i.activo and i.responsable_id is null;

  return jsonb_build_array(
    jsonb_build_object('clave', 'turnos', 'ok', n_turnos > 0,
      'detalle', case when n_turnos = 0 then 'Cargá al menos un turno' end),
    jsonb_build_object('clave', 'equipos', 'ok', n_equipos > 0,
      'detalle', case when n_equipos = 0 then 'Armá al menos un equipo' end),
    jsonb_build_object('clave', 'dotacion_mapeada', 'ok', n_sin_mapear = 0,
      'detalle', case when n_sin_mapear > 0 then
        format('Falta indicar puesto o turno en %s %s de la dotación exigida', n_sin_mapear,
               case when n_sin_mapear = 1 then 'requisito' else 'requisitos' end) end),
    jsonb_build_object('clave', 'indicadores', 'ok', n_sin_resp = 0,
      'detalle', case when n_sin_resp > 0 then
        format('Falta responsable en %s %s', n_sin_resp,
               case when n_sin_resp = 1 then 'indicador' else 'indicadores' end) end));
end $$;

-- D-016.
create function app.checklist_n3(servicio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.servicios;
  pct numeric;
  n_equipos int; sin_lider text; sin_gente text; dotacion text;
begin
  select * into s from public.servicios where id = servicio;
  if not found or not app.puede(s.organizacion_id, s.id, 'nivel3', 'V') then
    raise exception 'No encontramos el servicio' using errcode = 'P0002';
  end if;
  pct := coalesce(app.parametro_num(s.organizacion_id, s.id, 'dotacion_minima_pct'), 100);

  select count(*) into n_equipos from public.equipos e where e.servicio_id = s.id and e.activo;
  select string_agg(e.nombre, ', ' order by e.nombre) into sin_lider
    from public.equipos e where e.servicio_id = s.id and e.activo and e.lider_id is null;
  select string_agg(e.nombre, ', ' order by e.nombre) into sin_gente
    from public.equipos e
   where e.servicio_id = s.id and e.activo
     and not exists (select 1 from public.miembros m
                      where m.equipo_id = e.id and m.activo and m.fecha_ingreso <= current_date
                        and (m.fecha_egreso is null or m.fecha_egreso > current_date));
  select string_agg(coalesce(d.puesto_nombre, 'Sin puesto') || coalesce(' (' || d.turno_nombre || ')', '')
                    || ': ' || d."real" || ' de ' || ceil(d.exigida * pct / 100.0)::int,
                    '; ' order by d.puesto_nombre, d.turno_nombre)
    into dotacion
    from app.dotacion_servicio(s.id) d
   where d.exigida > 0 and (d.puesto_id is null or d."real" < ceil(d.exigida * pct / 100.0));

  return jsonb_build_array(
    jsonb_build_object('clave', 'equipos', 'ok', n_equipos > 0,
      'detalle', case when n_equipos = 0 then 'Armá al menos un equipo' end),
    jsonb_build_object('clave', 'lideres', 'ok', sin_lider is null,
      'detalle', case when sin_lider is not null then 'Equipos sin líder: ' || sin_lider end),
    jsonb_build_object('clave', 'miembros', 'ok', sin_gente is null,
      'detalle', case when sin_gente is not null then 'Equipos sin miembros: ' || sin_gente end),
    jsonb_build_object('clave', 'dotacion', 'ok', dotacion is null, 'minimo_pct', pct,
      'detalle', case when dotacion is not null then 'Falta dotación. ' || dotacion end));
end $$;

-- Rechaza la transición con todo lo que falta de un checklist.
create function app.exigir_checklist(lista jsonb, titulo text) returns void
language plpgsql immutable set search_path = '' as $$
declare
  faltan text;
begin
  select string_agg(x ->> 'detalle', '. ') into faltan
    from jsonb_array_elements(lista) x where not (x ->> 'ok')::boolean;
  if faltan is not null then
    raise exception '%: %', titulo, faltan using errcode = 'P0001';
  end if;
end $$;

-- PM del servicio: el de la ficha y quien tiene el perfil asignado en el servicio.
create function app.pms_servicio(org uuid, servicio uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.pm_id from public.servicios s where s.id = servicio and s.pm_id is not null
  union
  select a.usuario_id from public.asignaciones a
   where a.organizacion_id = org and a.servicio_id = servicio and a.perfil = 'pm' and a.activo
     and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
$$;

create function app.nombre_estado_servicio(estado text) returns text
language sql immutable set search_path = '' as $$
  select case estado
    when 'borrador' then 'Borrador' when 'definicion_revision' then 'Definición en revisión'
    when 'en_construccion' then 'En construcción' when 'listo_operar' then 'Listo para operar'
    when 'en_operacion' then 'En operación' when 'suspendido' then 'Suspendido'
    when 'finalizado' then 'Finalizado' else estado end
$$;

-- ---------------------------------------------------------------------------
-- Transición del servicio (reemplaza la de la Etapa 2)
-- ---------------------------------------------------------------------------

create or replace function app.servicio_transicion(servicio uuid, accion text, comentario text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.servicios;
  ap public.aprobaciones;
  nuevo text;
  yo uuid := (select auth.uid());
  indicadores int := 0;
  destinatario uuid;
  datos jsonb;
  a_id uuid;
  la_compuerta text;
  modulo_h text;
  destino text;
  coment text := nullif(trim(comentario), '');
begin
  select * into s from public.servicios where id = servicio and activo for update;
  if not found then
    raise exception 'El servicio no existe o está dado de baja' using errcode = 'P0002';
  end if;

  case accion
    -- ----- Compuerta N1 (Etapa 2) -----
    when 'enviar_revision' then
      if not app.puede(s.organizacion_id, s.id, 'nivel1', 'G') then
        raise exception 'No podés enviar la definición a revisión' using errcode = '42501';
      end if;
      if s.estado <> 'borrador' then
        raise exception 'Solo se envía a revisión un servicio en Borrador' using errcode = 'P0001';
      end if;
      if not exists (select 1 from public.documentos_contractuales d
                      where d.servicio_id = s.id and d.activo and d.tipo_doc in ('pliego', 'contrato')) then
        raise exception 'Cargá el pliego o el contrato antes de enviar' using errcode = 'P0001';
      end if;
      if not exists (select 1 from public.obligaciones o where o.servicio_id = s.id and o.activo) then
        raise exception 'Cargá al menos una obligación antes de enviar' using errcode = 'P0001';
      end if;
      la_compuerta := 'N1';
      nuevo := 'definicion_revision';

    when 'aprobar_n1', 'observar_n1' then
      if not app.puede(s.organizacion_id, s.id, 'nivel1', 'A') then
        raise exception 'Solo quien aprueba el nivel 1 decide la compuerta N1' using errcode = '42501';
      end if;
      if s.estado <> 'definicion_revision' then
        raise exception 'El servicio no tiene la definición en revisión' using errcode = 'P0001';
      end if;
      la_compuerta := 'N1';
      nuevo := case when accion = 'aprobar_n1' then 'en_construccion' else 'borrador' end;

    -- ----- Compuerta N2 (D-015) -----
    when 'pedir_n2' then
      if not app.puede(s.organizacion_id, s.id, 'nivel2', 'G') then
        raise exception 'No podés pedir la aprobación de la construcción' using errcode = '42501';
      end if;
      if s.estado <> 'en_construccion' then
        raise exception 'Solo se pide la compuerta N2 con el servicio En construcción' using errcode = 'P0001';
      end if;
      if exists (select 1 from public.aprobaciones a
                  where a.servicio_id = s.id and a.compuerta = 'N2' and a.resultado = 'pendiente') then
        raise exception 'La construcción ya está en revisión' using errcode = 'P0001';
      end if;
      perform app.exigir_checklist(app.checklist_n2(s.id), 'Todavía no se puede pedir N2');
      la_compuerta := 'N2';
      nuevo := 'en_construccion';   -- el estado no cambia: queda la aprobación pendiente

    when 'aprobar_n2', 'observar_n2' then
      if not app.puede(s.organizacion_id, s.id, 'nivel2', 'A') then
        raise exception 'Solo quien aprueba el nivel 2 decide la compuerta N2' using errcode = '42501';
      end if;
      if s.estado <> 'en_construccion' then
        raise exception 'El servicio no está En construcción' using errcode = 'P0001';
      end if;
      la_compuerta := 'N2';
      nuevo := case when accion = 'aprobar_n2' then 'listo_operar' else 'en_construccion' end;

    -- ----- Compuerta N3 (D-016): automática, sin aprobación de Dirección -----
    when 'habilitar_n3' then
      if not (app.puede(s.organizacion_id, s.id, 'nivel2', 'G') and app.puede(s.organizacion_id, s.id, 'nivel3', 'G')) then
        raise exception 'Solo el PM del servicio lo pasa a operación' using errcode = '42501';
      end if;
      if s.estado <> 'listo_operar' then
        raise exception 'Solo pasa a operación un servicio Listo para operar' using errcode = 'P0001';
      end if;
      perform app.exigir_checklist(app.checklist_n3(s.id), 'Todavía no puede pasar a operación');
      la_compuerta := 'N3';
      nuevo := 'en_operacion';

    -- ----- Estados de cierre -----
    when 'suspender', 'reanudar', 'finalizar' then
      if not app.puede(s.organizacion_id, s.id, 'nivel1', 'A') then
        raise exception 'Solo Dirección suspende, reanuda o finaliza un servicio' using errcode = '42501';
      end if;
      if accion = 'suspender' and s.estado <> 'en_operacion' then
        raise exception 'Solo se suspende un servicio En operación' using errcode = 'P0001';
      elsif accion = 'reanudar' and s.estado <> 'suspendido' then
        raise exception 'Solo se reanuda un servicio Suspendido' using errcode = 'P0001';
      elsif accion = 'finalizar' and s.estado not in ('listo_operar', 'en_operacion', 'suspendido') then
        raise exception 'El servicio no se puede finalizar en este estado' using errcode = 'P0001';
      end if;
      if accion in ('suspender', 'finalizar') and coment is null then
        raise exception 'Contá el motivo: el comentario es obligatorio' using errcode = 'P0001';
      end if;
      nuevo := case accion when 'suspender' then 'suspendido' when 'reanudar' then 'en_operacion' else 'finalizado' end;

    else
      raise exception 'Acción desconocida: %', accion using errcode = '22023';
  end case;

  if accion in ('observar_n1', 'observar_n2') and coment is null then
    raise exception 'Contá qué hay que corregir: el comentario es obligatorio' using errcode = 'P0001';
  end if;

  -- Aprobaciones: pedir abre una pendiente; aprobar u observar la cierra; N3 queda aprobada
  -- en el acto (la compuerta es automática).
  if accion in ('enviar_revision', 'pedir_n2') then
    insert into public.aprobaciones (organizacion_id, servicio_id, compuerta, solicitado_por, comentario_solicitud)
    values (s.organizacion_id, s.id, la_compuerta, yo, coment)
    returning * into ap;
  elsif accion in ('aprobar_n1', 'observar_n1', 'aprobar_n2', 'observar_n2') then
    select * into ap from public.aprobaciones a
     where a.servicio_id = s.id and a.compuerta = la_compuerta and a.resultado = 'pendiente'
     for update;
    if not found then
      raise exception 'No hay un pedido de aprobación % pendiente', la_compuerta using errcode = 'P0001';
    end if;
    update public.aprobaciones
       set resultado = case when accion like 'aprobar%' then 'aprobada' else 'observada' end,
           resuelto_por = yo, resuelto_en = now(), comentario = coment
     where id = ap.id
    returning * into ap;
  elsif accion = 'habilitar_n3' then
    insert into public.aprobaciones (organizacion_id, servicio_id, compuerta, resultado, solicitado_por,
                                     resuelto_por, resuelto_en, comentario)
    values (s.organizacion_id, s.id, 'N3', 'aprobada', yo, yo, now(), coment)
    returning * into ap;
  end if;

  perform set_config('app.en_transicion', 'on', true);

  if nuevo <> s.estado then
    update public.servicios set estado = nuevo where id = s.id;
  end if;

  if accion = 'aprobar_n1' then
    -- D-014: lo aprobado queda congelado; los cambios entran con una adenda.
    update public.documentos_contractuales set congelado = true where servicio_id = s.id and not congelado;
    update public.obligaciones set congelado = true where servicio_id = s.id and not congelado;
    update public.ans set congelado = true where servicio_id = s.id and not congelado;
    update public.requisitos_dotacion set congelado = true where servicio_id = s.id and not congelado;

    -- D-012: un indicador por cada ANS vigente.
    for a_id in select x.id from public.ans x where x.servicio_id = s.id and x.activo order by x.codigo loop
      if app.generar_indicador(a_id) is not null then
        indicadores := indicadores + 1;
      end if;
    end loop;
  end if;

  perform set_config('app.en_transicion', '', true);

  modulo_h := case la_compuerta when 'N2' then 'nivel2' when 'N3' then 'nivel3' else 'nivel1' end;
  destino := '/s/' || s.id || case la_compuerta when 'N2' then '/construccion' when 'N3' then '/equipo' else '/definicion' end;

  perform app.registrar_historial(s.organizacion_id, s.id, modulo_h, 'servicios', s.id, accion,
    s.estado, nuevo,
    jsonb_strip_nulls(jsonb_build_object(
      'aprobacion_id', ap.id, 'compuerta', la_compuerta, 'comentario', coment,
      'indicadores_generados', case when accion = 'aprobar_n1' then indicadores end)));

  -- Avisos
  datos := jsonb_build_object(
    'servicio', s.nombre,
    'compuerta', coalesce(la_compuerta, ''),
    'estado', app.nombre_estado_servicio(nuevo),
    'persona', coalesce((select nullif(u.nombre, '') from public.usuarios u where u.id = yo), 'Alguien'),
    'comentario', coalesce(coment, ''));

  if accion in ('enviar_revision', 'pedir_n2') then
    for destinatario in select app.aprobadores(s.organizacion_id, s.id, modulo_h) loop
      continue when destinatario = yo;
      perform app.notificar(destinatario, s.organizacion_id, 'compuerta_solicitada', datos, destino, ap.id);
    end loop;
  elsif accion in ('aprobar_n1', 'observar_n1', 'aprobar_n2', 'observar_n2') then
    if ap.solicitado_por is not null and ap.solicitado_por <> yo then
      perform app.notificar(ap.solicitado_por, s.organizacion_id,
        case when accion like 'aprobar%' then 'compuerta_aprobada' else 'compuerta_observada' end,
        datos, destino, ap.id);
    end if;
  else
    -- N3, suspender, reanudar, finalizar: a Dirección y al PM.
    for destinatario in
      select app.aprobadores(s.organizacion_id, s.id, 'nivel1')
      union select app.pms_servicio(s.organizacion_id, s.id)
    loop
      continue when destinatario = yo;
      perform app.notificar(destinatario, s.organizacion_id, 'servicio_estado', datos,
                            '/s/' || s.id || '/equipo', s.id);
    end loop;
  end if;

  return nuevo;
end $$;

-- Con N2 pendiente o el servicio finalizado los equipos no se tocan; antes de N1 sí (la
-- semilla y la Etapa 1 los cargan con el servicio en borrador).
create function app.proteger_equipo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  motivo text := app.motivo_nivel2_bloqueado(new.servicio_id);
begin
  if coalesce(current_setting('app.en_transicion', true), '') = 'on' then
    return new;
  end if;
  if motivo is not null and motivo <> 'Falta aprobar la definición del servicio' then
    raise exception '%', motivo using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger proteger before insert or update on public.equipos
  for each row execute function app.proteger_equipo();

-- ---------------------------------------------------------------------------
-- Revisión diaria (D-017): certificaciones y dotación faltante
-- ---------------------------------------------------------------------------

-- ¿Ya avisamos esto a esta persona desde «desde»?
create function app.ya_avisado(usuario uuid, tipo text, ref_id uuid, desde timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.notificaciones n
                  where n.usuario_id = usuario and n.tipo = ya_avisado.tipo
                    and n.ref_id = ya_avisado.ref_id and n.creado_en >= desde)
$$;

-- Avisa a la persona, sus coordinadores y los PM de sus servicios cuando una certificación
-- entra en «por vencer» y cuando vence. Un aviso por estado; si la certificación se
-- actualiza (renovación), vuelve a avisar. Devuelve los avisos creados.
create function app.revisar_certificaciones() returns int
language plpgsql security definer set search_path = '' as $$
declare
  c record;
  destinatario uuid;
  tipo text;
  srv uuid;
  total int := 0;
begin
  for c in
    select cp.*, app.estado_certificacion(cp.organizacion_id, cp.vence) as estado,
           coalesce(nullif(u.nombre, ''), u.correo) as persona
      from public.certificaciones_persona cp
      join public.organizaciones o on o.id = cp.organizacion_id and o.activo
      join public.usuarios u on u.id = cp.usuario_id
     where cp.activo and cp.vence is not null
  loop
    continue when c.estado not in ('por_vencer', 'vencida');
    tipo := 'certificacion_' || c.estado;
    select m.servicio_id into srv from public.miembros m
     where m.usuario_id = c.usuario_id and m.organizacion_id = c.organizacion_id and m.activo
     order by m.fecha_ingreso desc limit 1;

    for destinatario in
      select c.usuario_id
      union
      select m.coordinador_id from public.miembros m
       where m.usuario_id = c.usuario_id and m.organizacion_id = c.organizacion_id and m.activo
         and m.coordinador_id is not null
      union
      select p from public.miembros m, app.pms_servicio(m.organizacion_id, m.servicio_id) p
       where m.usuario_id = c.usuario_id and m.organizacion_id = c.organizacion_id and m.activo
    loop
      continue when app.ya_avisado(destinatario, tipo, c.id, c.actualizado_en);
      perform app.notificar(destinatario, c.organizacion_id, tipo,
        jsonb_build_object(
          'persona', c.persona,
          'quien', case when destinatario = c.usuario_id then 'Tu certificación' else 'La certificación de ' || c.persona end,
          'certificacion', c.nombre,
          'vence', to_char(c.vence, 'DD/MM/YYYY'),
          'dias', c.vence - current_date),
        case when srv is null then '/' else '/s/' || srv || '/persona/' || c.usuario_id end,
        c.id);
      total := total + 1;
    end loop;
  end loop;
  return total;
end $$;

-- Avisa a PM y supervisores de un servicio Listo para operar o En operación con dotación
-- por debajo de la exigida. Recuerda cada «dias_recordatorio_dotacion» días.
create function app.revisar_dotacion() returns int
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  destinatario uuid;
  total int := 0;
  dias int;
begin
  for s in
    select sv.id, sv.organizacion_id, sv.nombre, d.faltante, d.detalle
      from public.servicios sv
      join public.organizaciones o on o.id = sv.organizacion_id and o.activo
      cross join lateral (
        select sum(x.faltante)::int as faltante,
               string_agg(x.faltante || ' ' || coalesce(x.puesto_nombre, 'sin puesto')
                          || coalesce(' (' || x.turno_nombre || ')', ''), ', '
                          order by x.puesto_nombre, x.turno_nombre) filter (where x.faltante > 0) as detalle
          from app.dotacion_servicio(sv.id) x) d
     where sv.activo and sv.estado in ('listo_operar', 'en_operacion') and d.faltante > 0
  loop
    dias := coalesce(app.parametro_num(s.organizacion_id, s.id, 'dias_recordatorio_dotacion'), 7)::int;
    for destinatario in
      select app.pms_servicio(s.organizacion_id, s.id)
      union
      select a.usuario_id from public.asignaciones a
       where a.organizacion_id = s.organizacion_id and a.servicio_id = s.id and a.perfil = 'supervisor'
         and a.activo and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
    loop
      continue when app.ya_avisado(destinatario, 'dotacion_faltante', s.id, now() - make_interval(days => dias));
      perform app.notificar(destinatario, s.organizacion_id, 'dotacion_faltante',
        jsonb_build_object('servicio', s.nombre, 'faltante', s.faltante, 'detalle', s.detalle),
        '/s/' || s.id || '/equipo', s.id);
      total := total + 1;
    end loop;
  end loop;
  return total;
end $$;

create function app.revision_diaria() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return jsonb_build_object('certificaciones', app.revisar_certificaciones(),
                            'dotacion', app.revisar_dotacion());
end $$;

revoke execute on all functions in schema app from public;
grant execute on function
  app.servicio_transicion(uuid, text, text), app.checklist_n2(uuid), app.checklist_n3(uuid),
  app.dotacion_visible(uuid),
  app.nombre_estado_servicio(text)
to authenticated;

-- Todos los días a las 7:00 de Argentina (10:00 UTC). En la Etapa 4 se suma al job
-- «vencimientos» con el resto de los vencimientos y el correo.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('aldia-revision-diaria', '0 10 * * *', 'select app.revision_diaria()');

-- ---------------------------------------------------------------------------
-- Parámetros y plantillas de aviso (plantilla + organizaciones existentes)
-- ---------------------------------------------------------------------------

insert into public.parametros (organizacion_id, servicio_id, clave, valor_num, descripcion) values
  (null, null, 'dias_recordatorio_dotacion', 7, 'Cada cuántos días se recuerda la dotación faltante de un servicio');

insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes) values
  (null, 'servicio_estado',
   '{{servicio}} ahora está {{estado}}',
   '{{persona}} pasó {{servicio}} a {{estado}}. {{comentario}}',
   '{app,correo}', null),
  (null, 'certificacion_por_vencer',
   '{{quien}} vence el {{vence}}',
   '{{quien}} «{{certificacion}}» vence en {{dias}} días ({{vence}}). Conviene renovarla a tiempo.',
   '{app,correo}', 30),
  (null, 'certificacion_vencida',
   '{{quien}} está vencida',
   '{{quien}} «{{certificacion}}» venció el {{vence}}. Cargá la renovación cuando la tengas.',
   '{app,correo}', null),
  (null, 'dotacion_faltante',
   '{{servicio}}: falta dotación',
   'A {{servicio}} le faltan {{faltante}} personas para cubrir lo que pide el contrato: {{detalle}}.',
   '{app,correo}', null);

select set_config('app.sin_auditoria', 'on', true);
insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes)
select o.id, p.tipo, p.asunto, p.cuerpo, p.canales, p.dias_antes
  from public.organizaciones o
  cross join public.plantillas_aviso p
 where p.organizacion_id is null
   and p.tipo in ('servicio_estado', 'certificacion_por_vencer', 'certificacion_vencida', 'dotacion_faltante')
on conflict (organizacion_id, tipo) do nothing;
select set_config('app.sin_auditoria', '', true);
