-- Etapa 3 · Archivos de las certificaciones: siguen las reglas de la certificación (la ve quien
-- ve a la persona; la sube o la da de baja la persona o quien gestiona sus datos), no el
-- permiso del módulo. Datos ficticios.
begin;
select plan(11);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000008f0', 'operador@adj.test'),
  ('00000000-0000-0000-0000-000000000801', 'admin@adj.test'),
  ('00000000-0000-0000-0000-000000000802', 'rrhh@adj.test'),
  ('00000000-0000-0000-0000-000000000803', 'duena@adj.test'),
  ('00000000-0000-0000-0000-000000000804', 'otro@adj.test'),
  ('00000000-0000-0000-0000-000000000809', 'admin@otra.test');
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000008f0');

select pg_temp.como('00000000-0000-0000-0000-0000000008f0');
select set_config('test.org', app.crear_organizacion('Organización adjuntos', null, '00000000-0000-0000-0000-000000000801')::text, true);
select set_config('test.otra', app.crear_organizacion('Otra organización', null, '00000000-0000-0000-0000-000000000809')::text, true);
insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('test.org')::uuid
  from unnest(array['00000000-0000-0000-0000-000000000802', '00000000-0000-0000-0000-000000000803',
                    '00000000-0000-0000-0000-000000000804']::uuid[]) u;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000801');
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Mesa ficticia adjuntos', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios where nombre = 'Mesa ficticia adjuntos'), true);
select app.asignar('00000000-0000-0000-0000-000000000802', 'rrhh', current_setting('test.org')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000803', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select app.asignar('00000000-0000-0000-0000-000000000804', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);

-- La persona carga su certificación y le adjunta el archivo.
select pg_temp.como('00000000-0000-0000-0000-000000000803');
insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, vence)
values (current_setting('test.org')::uuid, '00000000-0000-0000-0000-000000000803', 'Certificación ficticia', current_date + 200);
select set_config('test.cert', (select id::text from public.certificaciones_persona where nombre = 'Certificación ficticia'), true);
select set_config('test.ruta', current_setting('test.org') || '/certificaciones_persona/' || current_setting('test.cert') || '/certificado.pdf', true);

select lives_ok(
  $$ insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, 'nivel3', 'certificaciones_persona', current_setting('test.cert')::uuid,
             current_setting('test.ruta'), 'certificado.pdf') $$,
  'La persona adjunta el archivo de su certificación');
select is((select count(*)::int from public.adjuntos where entidad = 'certificaciones_persona'), 1, 'La persona ve su archivo');

select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, servicio_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'nivel3', 'certificaciones_persona',
             current_setting('test.cert')::uuid, current_setting('test.ruta') || '.2', 'otro.pdf') $$,
  '42501', null, 'El archivo de una certificación no lleva servicio');

-- Otro agente del mismo servicio no ve ni toca el archivo.
select pg_temp.como('00000000-0000-0000-0000-000000000804');
select is((select count(*)::int from public.adjuntos where entidad = 'certificaciones_persona'), 0,
  'Otro agente no ve el archivo de una certificación ajena');
select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, 'nivel3', 'certificaciones_persona', current_setting('test.cert')::uuid,
             current_setting('test.ruta') || '.3', 'falso.pdf') $$,
  '42501', null, 'Otro agente no adjunta archivos a una certificación ajena');
update public.adjuntos set activo = false where entidad = 'certificaciones_persona';

-- RRHH (nivel 3 en toda la organización) ve y adjunta.
select pg_temp.como('00000000-0000-0000-0000-000000000802');
select is((select count(*)::int from public.adjuntos where entidad = 'certificaciones_persona' and activo), 1,
  'Otro agente no pudo dar de baja el archivo; RRHH lo ve');
select lives_ok(
  $$ insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, 'nivel3', 'certificaciones_persona', current_setting('test.cert')::uuid,
             current_setting('test.ruta') || '.rrhh', 'renovacion.pdf') $$,
  'RRHH adjunta el archivo de la certificación de una persona');
select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, 'nivel3', 'certificaciones_persona', gen_random_uuid(),
             current_setting('test.org') || '/certificaciones_persona/' || gen_random_uuid() || '/x.pdf', 'x.pdf') $$,
  '42501', null, 'No se adjunta a una certificación que no existe');

-- Otra organización no ve nada.
select pg_temp.como('00000000-0000-0000-0000-000000000809');
select is((select count(*)::int from public.adjuntos where entidad = 'certificaciones_persona'), 0,
  'Otra organización no ve los archivos de las certificaciones');

-- La persona da de baja su archivo; los documentos del nivel 1 siguen con su regla.
select pg_temp.como('00000000-0000-0000-0000-000000000803');
update public.adjuntos set activo = false where ruta_storage = current_setting('test.ruta');
select is((select count(*)::int from public.adjuntos where entidad = 'certificaciones_persona' and activo), 1,
  'La persona da de baja su archivo (queda el que subió RRHH)');
select throws_ok(
  $$ insert into public.adjuntos (organizacion_id, servicio_id, modulo, entidad, ref_id, ruta_storage, nombre)
     values (current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'nivel1', 'documentos_contractuales',
             gen_random_uuid(), current_setting('test.org') || '/documentos_contractuales/' || gen_random_uuid() || '/p.pdf', 'p.pdf') $$,
  '42501', null, 'Un agente sigue sin poder subir documentos contractuales');

select * from finish();
rollback;
