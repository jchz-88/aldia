-- Etapa 3 · Archivos de las certificaciones (PLAN §5.5, adjunto de certificaciones_persona).
-- Las certificaciones son de la persona y no tienen servicio, así que sus adjuntos no pueden
-- seguir el permiso del módulo: con servicio nulo, cualquiera que viera el nivel 3 en algún
-- servicio vería todos los archivos, y el PM de un servicio no podría subirlos. Los adjuntos de
-- entidad certificaciones_persona siguen las reglas de la certificación: los ve quien ve a la
-- persona (app.ve_persona) y los sube o da de baja la persona o quien gestiona sus datos
-- (app.gestiona_persona). El resto de las entidades sigue igual.

create function app.adjunto_permitido(org uuid, servicio uuid, modulo text, entidad text, ref uuid, verbo text)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  dueno uuid;
begin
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
revoke execute on function app.adjunto_permitido(uuid, uuid, text, text, uuid, text) from public;
grant execute on function app.adjunto_permitido(uuid, uuid, text, text, uuid, text) to authenticated;

drop policy ver on public.adjuntos;
drop policy crear on public.adjuntos;
drop policy baja on public.adjuntos;

create policy ver on public.adjuntos for select to authenticated
  using (app.adjunto_permitido(organizacion_id, servicio_id, modulo, entidad, ref_id, 'V'));
create policy crear on public.adjuntos for insert to authenticated
  with check (subido_por = (select auth.uid())
              and app.adjunto_permitido(organizacion_id, servicio_id, modulo, entidad, ref_id, 'R'));
create policy baja on public.adjuntos for update to authenticated
  using (subido_por = (select auth.uid()) or app.adjunto_permitido(organizacion_id, servicio_id, modulo, entidad, ref_id, 'G'))
  with check (subido_por = (select auth.uid()) or app.adjunto_permitido(organizacion_id, servicio_id, modulo, entidad, ref_id, 'G'));
