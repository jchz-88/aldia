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
--   administracion@austral.test  Administración de Mesa Austral (carga la definición de los servicios)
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
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000006', 'administracion@austral.test', 'Carla Administración');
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
                    '10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000005',
                    '10000000-0000-0000-0000-000000000006']::uuid[]) u;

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
select app.asignar('10000000-0000-0000-0000-000000000006', 'administracion', current_setting('dev.austral')::uuid);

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

-- Nivel 1 de Logística del Sur: pliego ficticio cargado en Borrador, listo para enviar a revisión.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000006","role":"authenticated"}', true);

insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo, numero, fecha, vigencia_desde, vigencia_hasta) values
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'pliego',
   'Pliego de bases y condiciones · Mesa de ayuda 2027', 'LP-07/2026', '2026-10-15', '2027-01-01', '2027-12-31'),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'anexo',
   'Anexo II · Niveles de servicio', 'LP-07/2026-A2', '2026-10-15', '2027-01-01', '2027-12-31');
select set_config('dev.pliego', (select id::text from public.documentos_contractuales where numero = 'LP-07/2026'), true);
select set_config('dev.anexo', (select id::text from public.documentos_contractuales where numero = 'LP-07/2026-A2'), true);

insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion, referencia, frecuencia, responsable_id) values
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, current_setting('dev.anexo')::uuid, 'ans',
   'Resolver los incidentes dentro del plazo según su prioridad', 'Anexo II, 2.1', 'Mensual', '10000000-0000-0000-0000-000000000003'),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, current_setting('dev.anexo')::uuid, 'ans',
   'Atender las llamadas sin superar el abandono máximo', 'Anexo II, 2.3', 'Mensual', '10000000-0000-0000-0000-000000000003'),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, current_setting('dev.pliego')::uuid, 'dotacion',
   'Mesa con agentes de primer nivel en dos turnos', 'Pliego, 5.2', null, null),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, current_setting('dev.pliego')::uuid, 'horario',
   'Atención de lunes a viernes de 7 a 21', 'Pliego, 4.1', null, null),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, current_setting('dev.pliego')::uuid, 'entregable',
   'Informe mensual de niveles de servicio dentro de los 5 días hábiles', 'Pliego, 7.3', 'Mensual', '10000000-0000-0000-0000-000000000003');

insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, prioridad, meta, sentido, unidad, ventana, regla_penalidad)
select current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, o.id, v.nombre, v.metrica, v.prioridad, v.meta, v.sentido, v.unidad, 'mensual', v.penalidad
  from public.obligaciones o
  join (values
    ('Anexo II, 2.1', 'Incidentes P1 resueltos en 4 h', '% resueltos en plazo', 'P1 · Crítica', 95, 'mayor_igual', '%', 'Descuento del 2 % de la factura mensual por cada punto debajo de la meta'),
    ('Anexo II, 2.1', 'Incidentes P2 resueltos en 8 h', '% resueltos en plazo', 'P2 · Alta', 90, 'mayor_igual', '%', null),
    ('Anexo II, 2.3', 'Abandono de llamadas', 'Tasa de abandono', null, 5, 'menor_igual', '%', null)
  ) as v(referencia, nombre, metrica, prioridad, meta, sentido, unidad, penalidad) on v.referencia = o.referencia
 where o.servicio_id = current_setting('dev.logistica')::uuid;

insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, turno, certificacion_exigida)
select current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, o.id, v.puesto, v.cantidad, v.turno, v.cert
  from public.obligaciones o
  cross join (values ('Agente de primer nivel', 6, 'Mañana', null), ('Agente de primer nivel', 4, 'Tarde', null),
                     ('Team leader', 1, 'Mañana', 'ITIL 4 Foundation')) as v(puesto, cantidad, turno, cert)
 where o.servicio_id = current_setting('dev.logistica')::uuid and o.tipo_obligacion = 'dotacion';

-- Boreal: un servicio, para comprobar a mano que no se cruza con Austral.
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('dev.boreal')::uuid, 'Mesa de ayuda Puerto Frío', 'Puerto Frío');

select set_config('request.jwt.claims', '', true);
