-- Invitaciones (D-008), delegación en cascada y catálogo de normas. Datos ficticios.
begin;
select plan(24);

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
                    json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f0', 'operador@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000001', 'nueva.admin@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000002', 'pm@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000003', 'otra@prueba.test', now()),
  ('00000000-0000-0000-0000-000000000004', 'sin.confirmar@prueba.test', null);
insert into public.operadores_plataforma (usuario_id) values ('00000000-0000-0000-0000-0000000000f0');

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Operador: crea la organización e invita a su primer Admin cuenta
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-0000000000f0');
select set_config('test.org', app.crear_organizacion('Organización de prueba')::text, true);

select lives_ok(
  $$ select set_config('test.tok_admin',
       (select token from app.invitar('Nueva.Admin@prueba.test', 'admin_cuenta', current_setting('test.org')::uuid)), true) $$,
  'El operador invita al primer Admin cuenta');
select throws_ok(
  $$ select app.invitar('x@prueba.test', 'pm', current_setting('test.org')::uuid) $$,
  '42501', null, 'El operador solo invita Admin cuenta');

-- Antes de ingresar (anon) se ven los datos mínimos de la invitación.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select organizacion from app.ver_invitacion(current_setting('test.tok_admin'))),
  'Organización de prueba', 'La invitación muestra la organización sin ingresar');
select is((select correo from app.ver_invitacion(current_setting('test.tok_admin'))),
  'nueva.admin@prueba.test', 'El correo queda normalizado en minúsculas');
select is((select count(*)::int from app.ver_invitacion('token-falso')), 0, 'Un token falso no muestra nada');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Aceptar
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000003');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_admin')) $$,
  '42501', null, 'Otra persona no acepta una invitación ajena');

select pg_temp.como('00000000-0000-0000-0000-000000000001');
select lives_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_admin')) $$,
  'La persona invitada acepta con su correo');
select ok(app.puede(current_setting('test.org')::uuid, null, 'organizacion', 'C'),
  'Queda como Admin cuenta de la organización');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_admin')) $$,
  'P0001', null, 'Una invitación aceptada no se usa dos veces');
select is((select vigente from app.ver_invitacion(current_setting('test.tok_admin'))), false,
  'La invitación aceptada deja de estar vigente');

-- ---------------------------------------------------------------------------
-- El Admin arma un servicio e invita a un PM; regenerar invalida el token anterior
-- ---------------------------------------------------------------------------

insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('test.org')::uuid, 'Servicio de prueba', 'Cliente ficticio');
select set_config('test.srv', (select id::text from public.servicios limit 1), true);

select set_config('test.inv_pm', invitacion_id::text, true), set_config('test.tok_pm', token, true)
  from app.invitar('pm@prueba.test', 'pm', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select set_config('test.tok_pm2', app.regenerar_invitacion(current_setting('test.inv_pm')::uuid), true);

select pg_temp.como('00000000-0000-0000-0000-000000000002');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_pm')) $$,
  'P0002', null, 'El token anterior a regenerar ya no sirve');
select lives_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_pm2')) $$,
  'El token regenerado sí sirve');
select ok(app.puede(current_setting('test.org')::uuid, current_setting('test.srv')::uuid, 'nivel2', 'G')
          and not app.puede(current_setting('test.org')::uuid, null, 'organizacion', 'C'),
  'El PM gestiona su servicio pero no configura la organización');

-- Delegación en cascada desde el PM
select throws_ok(
  $$ select app.invitar('otra@prueba.test', 'direccion', current_setting('test.org')::uuid) $$,
  '42501', null, 'El PM no invita perfiles de una capa superior');
select set_config('test.inv_sup', invitacion_id::text, true), set_config('test.tok_sup', token, true)
  from app.invitar('otra@prueba.test', 'supervisor', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select lives_ok(
  $$ select app.revocar_invitacion(current_setting('test.inv_sup')::uuid) $$,
  'El PM revoca una invitación que mandó');

select pg_temp.como('00000000-0000-0000-0000-000000000003');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_sup')) $$,
  'P0001', null, 'Una invitación revocada no se acepta');

-- Vencida
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select set_config('test.inv_tl', invitacion_id::text, true), set_config('test.tok_tl', token, true)
  from app.invitar('otra@prueba.test', 'tl', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
reset role;
update public.invitaciones set vence_en = now() - interval '1 minute' where id = current_setting('test.inv_tl')::uuid;
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-000000000003');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_tl')) $$,
  'P0001', null, 'Una invitación vencida no se acepta');

-- Correo sin confirmar
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select set_config('test.tok_sc', token, true)
  from app.invitar('sin.confirmar@prueba.test', 'agente', current_setting('test.org')::uuid, current_setting('test.srv')::uuid);
select pg_temp.como('00000000-0000-0000-0000-000000000004');
select throws_ok(
  $$ select app.aceptar_invitacion(current_setting('test.tok_sc')) $$,
  '42501', null, 'Con el correo sin confirmar no se acepta');

-- ---------------------------------------------------------------------------
-- Normas
-- ---------------------------------------------------------------------------

select pg_temp.como('00000000-0000-0000-0000-000000000002');

select is((select count(*)::int from public.requisitos r join public.normas n on n.id = r.norma_id
            where n.codigo = 'ISO9001:2026'), 28, 'ISO 9001:2026 cargada (28 requisitos)');
select is((select count(*)::int from public.requisitos r join public.normas n on n.id = r.norma_id
            where n.codigo = 'ISO20000-1:2018'), 29, 'ISO/IEC 20000-1:2018 cargada (29 requisitos)');
select throws_ok(
  $$ insert into public.normas (codigo, nombre, version) values ('X', 'X', '1') $$,
  '42501', null, 'Las organizaciones no modifican el catálogo de normas');

select lives_ok(
  $$ insert into public.servicio_normas (organizacion_id, servicio_id, norma_id)
     select current_setting('test.org')::uuid, current_setting('test.srv')::uuid, id
       from public.normas where codigo = 'ISO9001:2026' $$,
  'El PM define las normas que aplica su servicio');
select throws_ok(
  $$ insert into public.requisito_aplicabilidad (organizacion_id, servicio_id, requisito_id, aplica)
     select current_setting('test.org')::uuid, current_setting('test.srv')::uuid, r.id, false
       from public.requisitos r join public.normas n on n.id = r.norma_id
      where n.codigo = 'ISO9001:2026' and r.clausula = '8.3' $$,
  '23514', null, 'Una exclusión sin justificación no se acepta');
select throws_ok(
  $$ insert into public.requisito_aplicabilidad (organizacion_id, servicio_id, requisito_id, aplica, justificacion)
     select current_setting('test.org')::uuid, current_setting('test.srv')::uuid, r.id, false, 'No aplica'
       from public.requisitos r join public.normas n on n.id = r.norma_id
      where n.codigo = 'ISO20000-1:2018' and r.clausula = '8.4' $$,
  'P0001', null, 'No se excluye un requisito de una norma que el servicio no aplica');

select * from finish();
rollback;
