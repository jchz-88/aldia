-- Semilla de desarrollo (solo local). Datos siempre ficticios.
-- Contraseña de todas las cuentas de prueba: aldia-dev-2026
--
-- Personas:
--   operador@aldia.test      Operador de AlDía (crea organizaciones)
--   admin@austral.test       Admin cuenta de Mesa Austral S.A.
--   direccion@austral.test   Dirección de Mesa Austral
--   pm@austral.test          PM de «Mesa de ayuda Logística del Sur 2027»
--   doble@austral.test       PM en Logística del Sur y agente en Soporte Clínica Norte
--   agente@austral.test      Agente en Soporte Clínica Norte
--   admin@boreal.test        Admin cuenta de Servicios Boreal S.R.L. (otra organización)

create function pg_temp.usuario_prueba(id uuid, correo text, nombre text) returns void
language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', correo,
          extensions.crypt('aldia-dev-2026', extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', nombre),
          now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (id::text, id, jsonb_build_object('sub', id::text, 'email', correo, 'email_verified', true),
          'email', now(), now(), now());
$$;

select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000000', 'operador@aldia.test', 'Operación AlDía');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000001', 'admin@austral.test', 'Lucía Admin');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000002', 'direccion@austral.test', 'Martín Dirección');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000003', 'pm@austral.test', 'Paula PM');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000004', 'doble@austral.test', 'Diego Doble');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000005', 'agente@austral.test', 'Ana Agente');
select pg_temp.usuario_prueba('20000000-0000-0000-0000-000000000001', 'admin@boreal.test', 'Bruno Boreal');

insert into public.operadores_plataforma (usuario_id) values ('10000000-0000-0000-0000-000000000000');

-- El operador crea las dos organizaciones con su primer Admin cuenta.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000000","role":"authenticated"}', true);
select set_config('dev.austral', app.crear_organizacion('Mesa Austral S.A.', '30-11111111-1',
  '10000000-0000-0000-0000-000000000001')::text, true);
select set_config('dev.boreal', app.crear_organizacion('Servicios Boreal S.R.L.', '30-22222222-2',
  '20000000-0000-0000-0000-000000000001')::text, true);

insert into public.membresias (usuario_id, organizacion_id)
select u, current_setting('dev.austral')::uuid
  from unnest(array['10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
                    '10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000005']::uuid[]) u;

-- La Admin de Austral arma servicios y asigna perfiles.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into public.servicios (organizacion_id, nombre, cliente_nombre, cliente_area, pm_id, fecha_inicio, fecha_fin) values
  (current_setting('dev.austral')::uuid, 'Mesa de ayuda Logística del Sur 2027', 'Logística del Sur', 'Sistemas',
   '10000000-0000-0000-0000-000000000003', '2027-01-01', '2027-12-31'),
  (current_setting('dev.austral')::uuid, 'Soporte Clínica Norte', 'Clínica Norte', 'Tecnología',
   '10000000-0000-0000-0000-000000000004', '2027-03-01', null);
select set_config('dev.logistica', (select id::text from public.servicios where cliente_nombre = 'Logística del Sur'), true);
select set_config('dev.clinica', (select id::text from public.servicios where cliente_nombre = 'Clínica Norte'), true);

select app.asignar('10000000-0000-0000-0000-000000000002', 'direccion', current_setting('dev.austral')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000003', 'pm', current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000004', 'pm', current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000004', 'agente', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000005', 'agente', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);

insert into public.equipos (organizacion_id, servicio_id, nombre) values
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'Turno mañana'),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'Turno tarde');

insert into public.catalogos (organizacion_id, catalogo, valor, orden) values
  (current_setting('dev.austral')::uuid, 'canal', 'Teléfono', 1),
  (current_setting('dev.austral')::uuid, 'canal', 'Correo', 2),
  (current_setting('dev.austral')::uuid, 'canal', 'Portal de autogestión', 3);

insert into public.feriados (organizacion_id, fecha, nombre) values
  (current_setting('dev.austral')::uuid, '2027-01-01', 'Año nuevo'),
  (current_setting('dev.austral')::uuid, '2027-05-01', 'Día del trabajador');

select app.invitar('nueva.persona@austral.test', 'tl', current_setting('dev.austral')::uuid,
                   current_setting('dev.logistica')::uuid);

-- Boreal: un servicio, para comprobar a mano que no se cruza con Austral.
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('dev.boreal')::uuid, 'Mesa de ayuda Puerto Frío', 'Puerto Frío');

select set_config('request.jwt.claims', '', true);
