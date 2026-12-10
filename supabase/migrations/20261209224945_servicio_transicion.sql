-- Etapa 2 · Circuito del servicio hasta la compuerta N1 (PLAN §7.1, D-012, D-013, D-014).
--   Borrador → Definición en revisión      enviar_revision (gestiona el nivel 1)
--   Definición en revisión → En construcción  aprobar_n1 (aprueba el nivel 1: Dirección)
--   Definición en revisión → Borrador      observar_n1 (con comentario obligatorio)
-- Las compuertas N2 y N3, suspender y finalizar llegan en la Etapa 3.

-- El cambio de estado lo registra la transición: el trigger de historial de servicios ya no
-- suma una «edición» cuando cambia el estado.
drop trigger historial on public.servicios;
create trigger historial after insert on public.servicios
  for each row execute function app.historial_alta_cambio('nivel1');
create trigger historial_cambio after update on public.servicios
  for each row when (old.estado is not distinct from new.estado)
  execute function app.historial_alta_cambio('nivel1');

-- Personas que pueden aprobar <modulo> en el servicio (asignación vigente con A).
create function app.aprobadores(org uuid, servicio uuid, modulo text) returns setof uuid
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
     and p.modulo = aprobadores.modulo and p.verbo = 'A'
$$;

create function app.servicio_transicion(servicio uuid, accion text, comentario text default null)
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
begin
  select * into s from public.servicios where id = servicio and activo for update;
  if not found then
    raise exception 'El servicio no existe o está dado de baja' using errcode = 'P0002';
  end if;

  case accion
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

      insert into public.aprobaciones (organizacion_id, servicio_id, compuerta, solicitado_por, comentario_solicitud)
      values (s.organizacion_id, s.id, 'N1', yo, nullif(trim(comentario), ''))
      returning * into ap;
      nuevo := 'definicion_revision';

    when 'aprobar_n1', 'observar_n1' then
      if not app.puede(s.organizacion_id, s.id, 'nivel1', 'A') then
        raise exception 'Solo quien aprueba el nivel 1 decide la compuerta N1' using errcode = '42501';
      end if;
      if s.estado <> 'definicion_revision' then
        raise exception 'El servicio no tiene la definición en revisión' using errcode = 'P0001';
      end if;
      if accion = 'observar_n1' and length(trim(coalesce(comentario, ''))) = 0 then
        raise exception 'Contá qué hay que corregir: el comentario es obligatorio' using errcode = 'P0001';
      end if;

      select * into ap from public.aprobaciones
       where servicio_id = s.id and compuerta = 'N1' and resultado = 'pendiente' for update;
      if not found then
        raise exception 'No hay un pedido de aprobación N1 pendiente' using errcode = 'P0001';
      end if;

      update public.aprobaciones
         set resultado = case when accion = 'aprobar_n1' then 'aprobada' else 'observada' end,
             resuelto_por = yo, resuelto_en = now(), comentario = nullif(trim(servicio_transicion.comentario), '')
       where id = ap.id
      returning * into ap;
      nuevo := case when accion = 'aprobar_n1' then 'en_construccion' else 'borrador' end;

    else
      raise exception 'Acción desconocida o todavía no disponible: %', accion using errcode = '22023';
  end case;

  perform set_config('app.en_transicion', 'on', true);

  update public.servicios set estado = nuevo where id = s.id;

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

  perform app.registrar_historial(s.organizacion_id, s.id, 'nivel1', 'servicios', s.id, accion,
    s.estado, nuevo,
    jsonb_strip_nulls(jsonb_build_object(
      'aprobacion_id', ap.id, 'compuerta', ap.compuerta,
      'comentario', nullif(trim(comentario), ''),
      'indicadores_generados', case when accion = 'aprobar_n1' then indicadores end)));

  -- Avisos
  datos := jsonb_build_object(
    'servicio', s.nombre,
    'compuerta', ap.compuerta,
    'persona', coalesce((select nullif(u.nombre, '') from public.usuarios u where u.id = yo), 'Alguien'),
    'comentario', coalesce(nullif(trim(comentario), ''), ''));

  if accion = 'enviar_revision' then
    for destinatario in select app.aprobadores(s.organizacion_id, s.id, 'nivel1') loop
      continue when destinatario = yo;
      perform app.notificar(destinatario, s.organizacion_id, 'compuerta_solicitada', datos,
                            '/s/' || s.id || '/definicion', ap.id);
    end loop;
  elsif ap.solicitado_por is not null and ap.solicitado_por <> yo then
    perform app.notificar(ap.solicitado_por, s.organizacion_id,
      case when accion = 'aprobar_n1' then 'compuerta_aprobada' else 'compuerta_observada' end,
      datos, '/s/' || s.id || '/definicion', ap.id);
  end if;

  return nuevo;
end $$;

revoke execute on all functions in schema app from public;
grant execute on function app.servicio_transicion(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Plantillas de aviso de las compuertas (plantilla + organizaciones existentes)
-- ---------------------------------------------------------------------------

insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales) values
  (null, 'compuerta_solicitada',
   'Tenés una aprobación pendiente: {{servicio}}',
   '{{persona}} pidió aprobar la compuerta {{compuerta}} de {{servicio}}. Revisá la definición y decidí. {{comentario}}',
   '{app,correo}'),
  (null, 'compuerta_aprobada',
   '{{servicio}}: compuerta {{compuerta}} aprobada',
   '{{persona}} aprobó la compuerta {{compuerta}} de {{servicio}}. Ya podés seguir con el próximo nivel. {{comentario}}',
   '{app,correo}'),
  (null, 'compuerta_observada',
   '{{servicio}}: la compuerta {{compuerta}} tiene observaciones',
   '{{persona}} observó la compuerta {{compuerta}} de {{servicio}}: {{comentario}}. Corregí y volvé a enviarla.',
   '{app,correo}');

select set_config('app.sin_auditoria', 'on', true);
insert into public.plantillas_aviso (organizacion_id, tipo, asunto, cuerpo, canales)
select o.id, p.tipo, p.asunto, p.cuerpo, p.canales
  from public.organizaciones o
  cross join public.plantillas_aviso p
 where p.organizacion_id is null
   and p.tipo in ('compuerta_solicitada', 'compuerta_aprobada', 'compuerta_observada')
on conflict (organizacion_id, tipo) do nothing;
select set_config('app.sin_auditoria', '', true);
