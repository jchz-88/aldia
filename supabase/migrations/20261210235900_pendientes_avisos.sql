-- Etapa 4 · Mis pendientes, enlaces directos, inicio por perfil, vencimientos y cola de correo
-- (PLAN §9, §17.1 y §17.2; D-025, D-030).
--   · app.mis_pendientes(): bandeja única de lo que le toca a la persona, con la acción
--     concreta de cada fila. Cada etapa suma sus fuentes reemplazando esta función.
--   · app.resolver_enlace(entidad, id): ruta de la ficha para /r/<entidad>/<id>, o null si no
--     existe o no hay permiso (la pantalla lo dice sin error).
--   · app.pantalla_inicio(): ruta de inicio según el perfil (parámetros pantalla_inicio_<perfil>).
--   · app.vencimientos(): job diario que absorbe app.revision_diaria() y avisa tareas y
--     acciones por vencer y vencidas.
--   · Cola de correo: cada notificación con canal correo nace «pendiente»; pg_cron llama a la
--     Edge Function enviar-avisos (si está configurada en Vault) y esa función envía con Resend
--     o, sin clave, lo deja registrado como «simulado». Modo prueba: parametros.correo_prueba.

-- ---------------------------------------------------------------------------
-- Cola de correo
-- ---------------------------------------------------------------------------

alter table public.notificaciones
  add column correo_estado text check (correo_estado in ('pendiente', 'enviado', 'simulado', 'error', 'omitido')),
  add column correo_destino text,
  add column correo_detalle text,
  add column correo_en timestamptz,
  add column correo_intentos int not null default 0;
create index on public.notificaciones (creado_en) where correo_estado = 'pendiente';

create or replace function app.notificar(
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

  insert into public.notificaciones (organizacion_id, usuario_id, tipo, asunto, texto, destino, ref_id,
                                     canales, correo_estado)
  values (org, usuario, notificar.tipo,
          app.completar_plantilla(p.asunto, datos), app.completar_plantilla(p.cuerpo, datos),
          destino, ref_id, p.canales,
          case when 'correo' = any (p.canales) then 'pendiente' end)
  returning id into nueva;
  return nueva;
end $$;

-- Llama a la Edge Function enviar-avisos si hay correos pendientes y la URL y el secreto están
-- en Vault (aldia_url_funciones, aldia_secreto_avisos). Sin configuración no hace nada: los
-- correos quedan pendientes.
create extension if not exists pg_net with schema extensions;

create function app.despachar_correos() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  url text;
  secreto text;
begin
  if not exists (select 1 from public.notificaciones where correo_estado = 'pendiente') then
    return false;
  end if;
  begin
    select decrypted_secret into url from vault.decrypted_secrets where name = 'aldia_url_funciones';
    select decrypted_secret into secreto from vault.decrypted_secrets where name = 'aldia_secreto_avisos';
  exception when others then
    return false;
  end;
  if url is null or secreto is null then
    return false;
  end if;
  perform net.http_post(
    url := rtrim(url, '/') || '/enviar-avisos',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aldia-secreto', secreto),
    timeout_milliseconds := 10000);
  return true;
end $$;

select cron.schedule('aldia-correos', '* * * * *', 'select app.despachar_correos()');

-- La Edge Function toma un lote de correos pendientes (los reserva 5 minutos para no enviarlos
-- dos veces) con el destinatario real y la casilla del modo prueba, y después marca cada uno.
create function app.tomar_correos(limite int default 50)
returns table (id uuid, organizacion_id uuid, asunto text, texto text, destino text,
               nombre text, correo text, correo_prueba text)
language sql security definer set search_path = '' as $$
  with lote as (
    select n.id from public.notificaciones n
     where n.correo_estado = 'pendiente' and n.correo_intentos < 5
       and (n.correo_en is null or n.correo_en < now() - interval '5 minutes')
     order by n.creado_en
     limit limite
     for update skip locked
  ), tomadas as (
    update public.notificaciones n
       set correo_intentos = n.correo_intentos + 1, correo_en = now()
      from lote where n.id = lote.id
    returning n.*
  )
  select t.id, t.organizacion_id, t.asunto, t.texto, t.destino,
         coalesce(nullif(u.nombre, ''), u.correo), u.correo,
         nullif(trim(app.parametro_texto(t.organizacion_id, null, 'correo_prueba')), '')
    from tomadas t join public.usuarios u on u.id = t.usuario_id
$$;

create function app.marcar_correo(notificacion uuid, estado text, destino text, detalle text default null)
returns void
language sql security definer set search_path = '' as $$
  update public.notificaciones
     set correo_estado = case when marcar_correo.estado = 'pendiente' and correo_intentos >= 5 then 'error'
                              else marcar_correo.estado end,
         correo_destino = marcar_correo.destino,
         correo_detalle = marcar_correo.detalle, correo_en = now(),
         enviado_correo = marcar_correo.estado = 'enviado'
   where id = notificacion
$$;

-- ---------------------------------------------------------------------------
-- Mis pendientes
-- ---------------------------------------------------------------------------

create function app.mis_pendientes()
returns table (tipo text, ref_id uuid, servicio_id uuid, servicio text, codigo text, titulo text,
               verbo text, fecha date, destino text)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id)
  -- Tareas de acciones en ejecución a mi cargo.
  select 'tarea'::text, t.id, t.servicio_id, s.nombre, a.codigo, t.titulo, 'hacer'::text, t.fecha_limite,
         '/s/' || t.servicio_id || '/acciones/' || a.id
    from public.tareas t
    join public.acciones a on a.id = t.accion_id and a.activo and a.estado = 'en_ejecucion'
    join public.servicios s on s.id = t.servicio_id
   where t.activo and t.estado <> 'hecha' and t.responsable_id = (select id from yo)
     and app.es_miembro(t.organizacion_id)
  union all
  -- Acciones de las que soy responsable y que dependen de mí.
  select 'accion', a.id, a.servicio_id, s.nombre, a.codigo, a.titulo,
         case a.estado when 'en_ejecucion' then 'seguir' else 'analizar' end,
         a.fecha_plan, '/s/' || a.servicio_id || '/acciones/' || a.id
    from public.acciones a
    join public.servicios s on s.id = a.servicio_id
   where a.activo and a.estado in ('abierta', 'en_analisis', 'en_ejecucion')
     and a.responsable_id = (select id from yo) and app.es_miembro(a.organizacion_id)
  union all
  -- Acciones para verificar (Calidad, sin ser responsable: D-032).
  select 'verificacion', a.id, a.servicio_id, s.nombre, a.codigo, a.titulo, 'verificar',
         a.fecha_verificacion, '/s/' || a.servicio_id || '/acciones/' || a.id
    from public.acciones a
    join public.servicios s on s.id = a.servicio_id
   where a.activo and a.estado = 'en_verificacion' and app.puede_verificar(a.id)
  union all
  -- Eventos por clasificar o resolver (quien gestiona acciones).
  select 'evento', e.id, e.servicio_id, s.nombre, e.codigo, e.tipo_evento,
         case e.estado when 'registrado' then 'clasificar' else 'resolver' end,
         null::date, '/s/' || e.servicio_id || '/eventos?evento=' || e.id
    from public.eventos e
    join public.servicios s on s.id = e.servicio_id
   where e.activo and e.estado in ('registrado', 'clasificado')
     and app.puede(e.organizacion_id, e.servicio_id, 'acciones', 'G')
  union all
  -- Tareas del plan de transición a mi cargo.
  select 'transicion', p.id, p.servicio_id, s.nombre, p.codigo, p.titulo, 'hacer', p.fecha_limite,
         '/s/' || p.servicio_id || '/construccion'
    from public.plan_transicion p
    join public.servicios s on s.id = p.servicio_id
   where p.activo and p.estado <> 'hecha' and p.responsable_id = (select id from yo)
     and app.es_miembro(p.organizacion_id)
  union all
  -- Compuertas esperando aprobación.
  select 'compuerta', ap.id, ap.servicio_id, s.nombre, s.codigo, 'Compuerta ' || ap.compuerta, 'aprobar',
         null::date,
         '/s/' || ap.servicio_id || case ap.compuerta when 'N1' then '/definicion' else '/construccion' end
    from public.aprobaciones ap
    join public.servicios s on s.id = ap.servicio_id
   where ap.resultado = 'pendiente'
     and app.puede(ap.organizacion_id, ap.servicio_id, case ap.compuerta when 'N1' then 'nivel1' else 'nivel2' end, 'A')
  union all
  -- Mis certificaciones por vencer o vencidas.
  select 'certificacion', c.id, m.servicio_id, s.nombre, null, c.nombre, 'renovar', c.vence,
         case when m.servicio_id is null then '/' else '/s/' || m.servicio_id || '/persona/' || c.usuario_id end
    from public.certificaciones_persona c
    left join lateral (select x.servicio_id from public.miembros x
                        where x.usuario_id = c.usuario_id and x.organizacion_id = c.organizacion_id and x.activo
                        order by x.fecha_ingreso desc limit 1) m on true
    left join public.servicios s on s.id = m.servicio_id
   where c.activo and c.usuario_id = (select id from yo) and app.es_miembro(c.organizacion_id)
     and app.estado_certificacion(c.organizacion_id, c.vence) in ('por_vencer', 'vencida')
$$;

-- ---------------------------------------------------------------------------
-- Enlaces directos (/r/<entidad>/<id>)
-- ---------------------------------------------------------------------------

create function app.resolver_enlace(entidad text, id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
begin
  case entidad
    when 'acciones' then
      select a.organizacion_id, a.servicio_id, a.responsable_id into r from public.acciones a where a.id = resolver_enlace.id;
      if found and app.ve_accion(r.organizacion_id, r.servicio_id, resolver_enlace.id, r.responsable_id) then
        return '/s/' || r.servicio_id || '/acciones/' || resolver_enlace.id;
      end if;
    when 'eventos' then
      select e.organizacion_id, e.servicio_id, e.reportado_por, e.accion_id into r from public.eventos e where e.id = resolver_enlace.id;
      if found and app.puede(r.organizacion_id, r.servicio_id, 'acciones', 'V')
         and (app.ve_acciones(r.organizacion_id, r.servicio_id) or r.reportado_por = (select auth.uid())) then
        return '/s/' || r.servicio_id || '/eventos?evento=' || resolver_enlace.id;
      end if;
    when 'tareas' then
      select t.accion_id, a.organizacion_id, a.servicio_id, a.responsable_id, t.responsable_id as resp_tarea into r
        from public.tareas t join public.acciones a on a.id = t.accion_id where t.id = resolver_enlace.id;
      if found and (r.resp_tarea = (select auth.uid())
                    or app.ve_accion(r.organizacion_id, r.servicio_id, r.accion_id, r.responsable_id)) then
        return '/s/' || r.servicio_id || '/acciones/' || r.accion_id;
      end if;
    when 'servicios' then
      select s.organizacion_id into r from public.servicios s where s.id = resolver_enlace.id;
      if found and resolver_enlace.id in (select app.servicios_visibles()) then
        return '/s/' || resolver_enlace.id || '/definicion';
      end if;
    when 'certificaciones_persona' then
      select c.organizacion_id, c.usuario_id into r from public.certificaciones_persona c where c.id = resolver_enlace.id;
      if found and app.ve_persona(r.organizacion_id, r.usuario_id) then
        return coalesce((select '/s/' || m.servicio_id || '/persona/' || r.usuario_id
                           from public.miembros m
                          where m.usuario_id = r.usuario_id and m.organizacion_id = r.organizacion_id and m.activo
                          order by m.fecha_ingreso desc limit 1), '/');
      end if;
    else
      return null;
  end case;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- Pantalla de inicio por perfil (D-025)
-- ---------------------------------------------------------------------------

-- Ruta de inicio de la persona: la del perfil vigente de capa más alta que tenga una pantalla
-- configurada (parámetro pantalla_inicio_<perfil> de la organización o global). Si no hay, «/».
create function app.pantalla_inicio() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select app.parametro_texto(a.organizacion_id, null, 'pantalla_inicio_' || a.perfil)
      from app.mis_asignaciones() a
     where app.parametro_texto(a.organizacion_id, null, 'pantalla_inicio_' || a.perfil) is not null
     order by app.capa_perfil(a.perfil), a.creado_en
     limit 1), '/')
$$;

-- Una fila global por perfil para que la organización la pueda cambiar desde Configuración.
insert into public.parametros (organizacion_id, servicio_id, clave, valor_texto, descripcion)
select null, null, 'pantalla_inicio_' || p,
       case when p in ('supervisor', 'tl', 'calidad', 'agente') then '/mis-pendientes' else '/' end,
       'Pantalla de inicio del perfil ' || app.nombre_perfil(p)
  from unnest(app.perfiles()) p;

insert into public.parametros (organizacion_id, servicio_id, clave, valor_texto, descripcion) values
  (null, null, 'correo_prueba', '', 'Modo prueba: si tiene una casilla, todos los correos van ahí (con el destinatario real en el texto)');

insert into public.parametros (organizacion_id, servicio_id, clave, valor_num, descripcion) values
  (null, null, 'dias_recordatorio_vencido', 7, 'Cada cuántos días se recuerda algo vencido');

-- ---------------------------------------------------------------------------
-- Vencimientos (job diario, PLAN §9). Absorbe la revisión diaria de la Etapa 3 (D-017).
-- ---------------------------------------------------------------------------

create function app.revisar_vencimientos_acciones() returns int
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  quien uuid;
  total int := 0;
  aviso int;
  recordar int;
  tipo text;
begin
  -- Tareas por vencer y vencidas → su responsable.
  for r in
    select t.*, a.codigo, a.titulo as accion_titulo,
           (select s.nombre from public.servicios s where s.id = t.servicio_id) as servicio
      from public.tareas t
      join public.acciones a on a.id = t.accion_id and a.activo and a.estado = 'en_ejecucion'
      join public.organizaciones o on o.id = t.organizacion_id and o.activo
     where t.activo and t.estado <> 'hecha' and t.fecha_limite is not null and t.responsable_id is not null
  loop
    aviso := coalesce(app.parametro_num(r.organizacion_id, r.servicio_id, 'dias_aviso_vencimiento'), 7)::int;
    recordar := coalesce(app.parametro_num(r.organizacion_id, r.servicio_id, 'dias_recordatorio_vencido'), 7)::int;
    if r.fecha_limite < current_date then
      tipo := 'tarea_vencida';
      continue when app.ya_avisado(r.responsable_id, tipo, r.id,
                                   greatest(r.actualizado_en, now() - make_interval(days => recordar)));
    elsif r.fecha_limite <= current_date + aviso then
      tipo := 'tarea_por_vencer';
      continue when app.ya_avisado(r.responsable_id, tipo, r.id, r.actualizado_en);
    else
      continue;
    end if;
    perform app.notificar(r.responsable_id, r.organizacion_id, tipo,
      jsonb_build_object('tarea', r.titulo, 'codigo', r.codigo, 'titulo', r.accion_titulo,
                         'servicio', r.servicio, 'fecha', to_char(r.fecha_limite, 'DD/MM/YYYY')),
      '/r/tareas/' || r.id, r.id);
    total := total + 1;
  end loop;

  -- Acciones con el plan vencido → responsable; verificación vencida → Calidad.
  for r in
    select a.*, (select s.nombre from public.servicios s where s.id = a.servicio_id) as servicio
      from public.acciones a
      join public.organizaciones o on o.id = a.organizacion_id and o.activo
     where a.activo
       and ((a.estado in ('abierta', 'en_analisis', 'en_ejecucion') and a.fecha_plan < current_date)
            or (a.estado = 'en_verificacion' and a.fecha_verificacion < current_date))
  loop
    recordar := coalesce(app.parametro_num(r.organizacion_id, r.servicio_id, 'dias_recordatorio_vencido'), 7)::int;
    if r.estado = 'en_verificacion' then
      for quien in select u from app.aprobadores(r.organizacion_id, r.servicio_id, 'acciones') u
                    where u is distinct from r.responsable_id loop
        continue when app.ya_avisado(quien, 'verificacion_vencida', r.id,
                                     greatest(r.actualizado_en, now() - make_interval(days => recordar)));
        perform app.notificar(quien, r.organizacion_id, 'verificacion_vencida',
          jsonb_build_object('codigo', r.codigo, 'titulo', r.titulo, 'servicio', r.servicio,
                             'fecha', to_char(r.fecha_verificacion, 'DD/MM/YYYY')),
          '/r/acciones/' || r.id, r.id);
        total := total + 1;
      end loop;
    elsif r.responsable_id is not null
          and not app.ya_avisado(r.responsable_id, 'accion_vencida', r.id,
                                 greatest(r.actualizado_en, now() - make_interval(days => recordar))) then
      perform app.notificar(r.responsable_id, r.organizacion_id, 'accion_vencida',
        jsonb_build_object('codigo', r.codigo, 'titulo', r.titulo, 'servicio', r.servicio,
                           'fecha', to_char(r.fecha_plan, 'DD/MM/YYYY')),
        '/r/acciones/' || r.id, r.id);
      total := total + 1;
    end if;
  end loop;
  return total;
end $$;

create function app.vencimientos() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return app.revision_diaria() || jsonb_build_object('acciones', app.revisar_vencimientos_acciones());
end $$;

-- Un solo job diario a las 7:00 de Argentina (10:00 UTC) en lugar del de la Etapa 3.
select cron.unschedule('aldia-revision-diaria')
 where exists (select 1 from cron.job where jobname = 'aldia-revision-diaria');
select cron.schedule('aldia-vencimientos', '0 10 * * *', 'select app.vencimientos()');

insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes) values
  (null, 'tarea_por_vencer', 'La tarea «{{tarea}}» vence el {{fecha}}',
   'Tu tarea «{{tarea}}» de la acción {{codigo}} ({{servicio}}) vence el {{fecha}}.', '{app,correo}', null),
  (null, 'tarea_vencida', 'La tarea «{{tarea}}» está vencida',
   'Tu tarea «{{tarea}}» de la acción {{codigo}} ({{servicio}}) venció el {{fecha}}. Actualizá el avance o hablá con quien lleva la acción.',
   '{app,correo}', null),
  (null, 'accion_vencida', '{{codigo}} tiene el plan vencido',
   'La acción {{codigo}} «{{titulo}}» de {{servicio}} tenía fecha {{fecha}} y sigue abierta.', '{app,correo}', null),
  (null, 'verificacion_vencida', '{{codigo}}: la verificación está vencida',
   'La verificación de eficacia de {{codigo}} «{{titulo}}» ({{servicio}}) estaba prevista para el {{fecha}}.',
   '{app,correo}', null);

select set_config('app.sin_auditoria', 'on', true);
insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales, dias_antes)
select o.id, p.tipo, p.asunto, p.cuerpo, p.canales, p.dias_antes
  from public.organizaciones o
  cross join public.plantillas_aviso p
 where p.organizacion_id is null
   and p.tipo in ('tarea_por_vencer', 'tarea_vencida', 'accion_vencida', 'verificacion_vencida')
on conflict (organizacion_id, tipo) do nothing;
select set_config('app.sin_auditoria', '', true);

-- ---------------------------------------------------------------------------
-- PDF de la acción cerrada (D-031): la Edge Function generar-pdf lo registra con esta función
-- (solo service_role).
-- ---------------------------------------------------------------------------

create function app.registrar_pdf_accion(accion uuid, ruta text, nombre text, tamano bigint,
                                         hash text, generado_por uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  ac public.acciones;
  adj uuid;
begin
  select * into ac from public.acciones where id = accion for update;
  if not found or ac.estado <> 'cerrada' then
    raise exception 'La acción no está cerrada' using errcode = 'P0001';
  end if;
  if ac.pdf_adjunto_id is not null then
    return ac.pdf_adjunto_id;
  end if;
  insert into public.adjuntos (organizacion_id, servicio_id, modulo, entidad, ref_id, ruta_storage,
                               nombre, tamano, tipo_mime, subido_por)
  values (ac.organizacion_id, ac.servicio_id, 'acciones', 'acciones', ac.id, ruta, nombre, tamano,
          'application/pdf', generado_por)
  returning id into adj;
  perform set_config('app.en_transicion', 'on', true);
  update public.acciones set pdf_adjunto_id = adj where id = ac.id;
  perform set_config('app.en_transicion', '', true);
  insert into public.historial (organizacion_id, servicio_id, modulo, entidad, ref_id, accion, detalle, usuario_id)
  values (ac.organizacion_id, ac.servicio_id, 'acciones', 'acciones', ac.id, 'pdf',
          jsonb_build_object('archivo', nombre, 'sha256', hash, 'adjunto_id', adj), generado_por);
  return adj;
end $$;

-- ---------------------------------------------------------------------------
-- Adjuntos de acciones (el PDF de cierre): los ve quien ve la acción, no todo el módulo.
-- Así el agente no lista los PDF de acciones ajenas.
-- ---------------------------------------------------------------------------

create or replace function app.adjunto_permitido(org uuid, servicio uuid, modulo text, entidad text, ref uuid, verbo text)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  dueno uuid;
  ac public.acciones;
begin
  if entidad = 'acciones' then
    select * into ac from public.acciones a where a.id = ref and a.organizacion_id = org;
    if not found or modulo <> 'acciones' or servicio is distinct from ac.servicio_id then
      return false;
    end if;
    if verbo = 'V' then
      return app.ve_accion(org, ac.servicio_id, ac.id, ac.responsable_id);
    end if;
    return app.lleva_accion(org, ac.servicio_id, ac.responsable_id);
  end if;
  if entidad <> 'certificaciones_persona' then
    return app.puede(org, servicio, modulo, verbo);
  end if;
  if servicio is not null or modulo <> 'nivel3' then
    return false;
  end if;
  select c.usuario_id into dueno
    from public.certificaciones_persona c
   where c.id = ref and c.organizacion_id = org;
  if dueno is null then
    return false;
  end if;
  if verbo = 'V' then
    return app.ve_persona(org, dueno);
  end if;
  return dueno = (select auth.uid()) or app.gestiona_persona(org, dueno);
end;
$$;
grant execute on function app.adjunto_permitido(uuid, uuid, text, text, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Historial del motor: lo ve quien ve el evento, la acción o la tarea (no todo el módulo),
-- para que «lo propio» del agente no muestre comentarios de acciones ajenas.
-- ---------------------------------------------------------------------------

create function app.ve_historial(org uuid, servicio uuid, modulo text, entidad text, ref uuid)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  ac public.acciones;
  e public.eventos;
begin
  if modulo <> 'acciones' then
    return app.puede(org, servicio, modulo, 'V');
  end if;
  if not app.puede(org, servicio, 'acciones', 'V') then
    return false;
  end if;
  if app.ve_acciones(org, servicio) then
    return true;
  end if;
  case entidad
    when 'acciones' then
      select * into ac from public.acciones a where a.id = ref;
    when 'tareas' then
      select a.* into ac from public.acciones a join public.tareas t on t.accion_id = a.id where t.id = ref;
    when 'eventos' then
      select * into e from public.eventos x where x.id = ref;
      return found and e.reportado_por = (select auth.uid());
    else
      return false;
  end case;
  return found and app.ve_accion(org, ac.servicio_id, ac.id, ac.responsable_id);
end;
$$;

drop policy ver on public.historial;
create policy ver on public.historial for select to authenticated
  using (app.ve_historial(organizacion_id, servicio_id, modulo, entidad, ref_id));

-- ---------------------------------------------------------------------------
-- Personas del servicio para elegir responsables de acciones y tareas: quienes tienen una
-- asignación vigente en el servicio o en toda la organización. Solo nombre, para quien
-- lleva acciones ahí (el TL arma el plan con su equipo aunque no vea la tabla de personas).
-- ---------------------------------------------------------------------------

create function app.personas_servicio(servicio uuid)
returns table (id uuid, nombre text)
language sql stable security definer set search_path = '' as $$
  select distinct u.id, coalesce(nullif(u.nombre, ''), u.correo)
    from public.servicios s
    join public.asignaciones a on a.organizacion_id = s.organizacion_id
     and (a.servicio_id is null or a.servicio_id = s.id)
     and a.activo and a.desde <= current_date and (a.hasta is null or a.hasta >= current_date)
    join public.membresias m on m.usuario_id = a.usuario_id and m.organizacion_id = a.organizacion_id and m.activo
    join public.usuarios u on u.id = a.usuario_id
   where s.id = personas_servicio.servicio
     and (app.puede(s.organizacion_id, s.id, 'acciones', 'G')
          -- El responsable de una acción (sin G) también arma su plan.
          or (app.puede(s.organizacion_id, s.id, 'acciones', 'V')
              and exists (select 1 from public.acciones ac
                           where ac.servicio_id = s.id and ac.activo
                             and ac.responsable_id = (select auth.uid()))))
   order by 2
$$;

-- ---------------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema app from public;
grant execute on function app.mis_pendientes(), app.resolver_enlace(text, uuid), app.pantalla_inicio(),
  app.ve_historial(uuid, uuid, text, text, uuid), app.personas_servicio(uuid) to authenticated;
grant usage on schema app to service_role;
grant execute on function app.registrar_pdf_accion(uuid, text, text, bigint, text, uuid),
  app.tomar_correos(int), app.marcar_correo(uuid, text, text, text) to service_role;
