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
--   pm.clinica@austral.test  PM de «Soporte Clínica Norte» (servicio listo para operar)
--   tl@austral.test          Team leader en Soporte Clínica Norte
--   rrhh@austral.test        RRHH de Mesa Austral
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
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000007', 'pm.clinica@austral.test', 'Rocío PM');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000008', 'tl@austral.test', 'Tomás Líder');
select pg_temp.usuario_prueba('10000000-0000-0000-0000-000000000009', 'rrhh@austral.test', 'Rita RRHH');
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
                    '10000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000007',
                    '10000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000009']::uuid[]) u;

-- La Admin de Austral arma servicios y asigna perfiles.
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);

insert into public.servicios (organizacion_id, nombre, cliente_nombre, cliente_area, pm_id, fecha_inicio, fecha_fin) values
  (current_setting('dev.austral')::uuid, 'Mesa de ayuda Logística del Sur 2027', 'Logística del Sur', 'Sistemas',
   '10000000-0000-0000-0000-000000000003', '2027-01-01', '2027-12-31'),
  (current_setting('dev.austral')::uuid, 'Soporte Clínica Norte', 'Clínica Norte', 'Tecnología',
   '10000000-0000-0000-0000-000000000007', '2027-03-01', null);
select set_config('dev.logistica', (select id::text from public.servicios where cliente_nombre = 'Logística del Sur'), true);
select set_config('dev.clinica', (select id::text from public.servicios where cliente_nombre = 'Clínica Norte'), true);

select app.asignar('10000000-0000-0000-0000-000000000002', 'direccion', current_setting('dev.austral')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000003', 'pm', current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000004', 'pm', current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000004', 'agente', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000005', 'agente', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000006', 'administracion', current_setting('dev.austral')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000007', 'pm', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000008', 'tl', current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid);
select app.asignar('10000000-0000-0000-0000-000000000009', 'rrhh', current_setting('dev.austral')::uuid);

insert into public.equipos (organizacion_id, servicio_id, nombre) values
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'Turno mañana'),
  (current_setting('dev.austral')::uuid, current_setting('dev.logistica')::uuid, 'Turno tarde');

-- El catálogo «canal» viene por defecto (Etapa 3); la organización suma uno propio.
insert into public.catalogos (organizacion_id, catalogo, valor, orden) values
  (current_setting('dev.austral')::uuid, 'canal', 'WhatsApp', 6);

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

-- ---------------------------------------------------------------------------
-- Soporte Clínica Norte (Etapa 3): definición aprobada, construcción aprobada y equipo
-- cargado. Queda «Listo para operar» con un agente menos de lo exigido (el mínimo del
-- servicio es 60 %, así que puede pasar a operación) y una certificación vencida.
-- ---------------------------------------------------------------------------

create function pg_temp.como(usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

select pg_temp.como('10000000-0000-0000-0000-000000000006');  -- Administración
insert into public.documentos_contractuales (organizacion_id, servicio_id, tipo_doc, titulo, numero, fecha, vigencia_desde) values
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'contrato',
   'Contrato de soporte a usuarios · Clínica Norte', 'CN-2027-01', '2026-11-20', '2027-03-01');
insert into public.obligaciones (organizacion_id, servicio_id, documento_id, tipo_obligacion, descripcion, referencia, frecuencia)
select organizacion_id, servicio_id, id, v.tipo, v.descripcion, v.referencia, v.frecuencia
  from public.documentos_contractuales,
       (values ('ans', 'Responder los pedidos dentro de la primera hora hábil', 'Cláusula 6.1', 'Mensual'),
               ('dotacion', 'Agentes de soporte y un team leader en horario de atención', 'Cláusula 4.2', null)) v(tipo, descripcion, referencia, frecuencia)
 where numero = 'CN-2027-01';
insert into public.ans (organizacion_id, servicio_id, obligacion_id, nombre, metrica, meta, sentido, unidad, ventana)
select organizacion_id, servicio_id, id, 'Primera respuesta en 1 h', '% respondidos en plazo', 90, 'mayor_igual', '%', 'mensual'
  from public.obligaciones where servicio_id = current_setting('dev.clinica')::uuid and tipo_obligacion = 'ans';
insert into public.requisitos_dotacion (organizacion_id, servicio_id, obligacion_id, puesto_nombre, cantidad, turno, certificacion_exigida)
select o.organizacion_id, o.servicio_id, o.id, v.puesto, v.cantidad, v.turno, v.cert
  from public.obligaciones o,
       (values ('Agente de soporte', 3, 'Mañana', null), ('Team leader', 1, null, 'ITIL 4 Foundation')) v(puesto, cantidad, turno, cert)
 where o.servicio_id = current_setting('dev.clinica')::uuid and o.tipo_obligacion = 'dotacion';
select app.servicio_transicion(current_setting('dev.clinica')::uuid, 'enviar_revision');
select pg_temp.como('10000000-0000-0000-0000-000000000002');  -- Dirección
select app.servicio_transicion(current_setting('dev.clinica')::uuid, 'aprobar_n1', 'Coincide con el contrato firmado');

select pg_temp.como('10000000-0000-0000-0000-000000000007');  -- PM de Clínica
insert into public.turnos (organizacion_id, servicio_id, nombre, dias, hora_desde, hora_hasta) values
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Mañana', '{1,2,3,4,5}', '07:00', '13:00'),
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Guardia nocturna', '{1,2,3,4,5,6,7}', '22:00', '06:00');
insert into public.equipos (organizacion_id, servicio_id, nombre, turno_id, lider_id)
select organizacion_id, servicio_id, 'Equipo mañana', id, '10000000-0000-0000-0000-000000000008'
  from public.turnos where servicio_id = current_setting('dev.clinica')::uuid and nombre = 'Mañana';
insert into public.puestos (organizacion_id, nombre, mision) values
  (current_setting('dev.austral')::uuid, 'Agente de soporte', 'Atender y resolver los pedidos de primer nivel'),
  (current_setting('dev.austral')::uuid, 'Team leader', 'Coordinar al equipo del turno y cuidar los niveles de servicio');
insert into public.competencias (organizacion_id, nombre, categoria, niveles_descriptos) values
  (current_setting('dev.austral')::uuid, 'Atención al usuario', 'Blanda',
   '{"1":"Sigue el guion","2":"Adapta el trato","3":"Maneja casos difíciles","4":"Enseña a otros"}'),
  (current_setting('dev.austral')::uuid, 'Gestión de incidentes', 'Técnica',
   '{"1":"Registra y deriva","2":"Clasifica y prioriza","3":"Resuelve y documenta","4":"Mejora el proceso"}');
insert into public.puesto_competencias (organizacion_id, puesto_id, competencia_id, nivel_requerido, critica)
select current_setting('dev.austral')::uuid, p.id, c.id, v.nivel, v.critica
  from (values ('Agente de soporte', 'Atención al usuario', 3, true), ('Agente de soporte', 'Gestión de incidentes', 2, false),
               ('Team leader', 'Gestión de incidentes', 4, true)) v(puesto, competencia, nivel, critica)
  join public.puestos p on p.nombre = v.puesto and p.organizacion_id = current_setting('dev.austral')::uuid
  join public.competencias c on c.nombre = v.competencia and c.organizacion_id = current_setting('dev.austral')::uuid;
update public.requisitos_dotacion r
   set puesto_id = (select p.id from public.puestos p where p.nombre = r.puesto_nombre and p.organizacion_id = r.organizacion_id),
       turno_id = (select t.id from public.turnos t where t.nombre = r.turno and t.servicio_id = r.servicio_id)
 where r.servicio_id = current_setting('dev.clinica')::uuid;
update public.indicadores set responsable_id = '10000000-0000-0000-0000-000000000007', umbral_alerta = 92
 where servicio_id = current_setting('dev.clinica')::uuid;
insert into public.catalogo_servicios (organizacion_id, servicio_id, nombre, canal, horario) values
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Alta de usuarios del sistema de turnos', 'Portal', 'Lun a Vie de 7 a 13'),
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Soporte a puestos de admisión', 'Teléfono', 'Todos los días');
insert into public.plan_transicion (organizacion_id, servicio_id, titulo, responsable_id, fecha_limite) values
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Relevar el inventario de puestos de admisión',
   '10000000-0000-0000-0000-000000000008', current_date - 3),
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'Capacitar al equipo en la herramienta de tickets',
   '10000000-0000-0000-0000-000000000007', current_date + 14);
select app.tarea_transicion(id, 'hecha') from public.plan_transicion
 where servicio_id = current_setting('dev.clinica')::uuid and titulo like 'Capacitar%';
insert into public.parametros (organizacion_id, servicio_id, clave, valor_num) values
  (current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, 'dotacion_minima_pct', 60);
select app.servicio_transicion(current_setting('dev.clinica')::uuid, 'pedir_n2', 'Estructura completa para revisar');
select pg_temp.como('10000000-0000-0000-0000-000000000002');  -- Dirección
select app.servicio_transicion(current_setting('dev.clinica')::uuid, 'aprobar_n2');

select pg_temp.como('10000000-0000-0000-0000-000000000007');  -- PM de Clínica: el equipo
insert into public.miembros (organizacion_id, servicio_id, equipo_id, usuario_id, puesto_id, coordinador_id, fecha_ingreso, alias_herramienta)
select current_setting('dev.austral')::uuid, current_setting('dev.clinica')::uuid, e.id, v.usuario::uuid, p.id, v.coordinador::uuid,
       current_date - 30, v.alias
  from (values ('10000000-0000-0000-0000-000000000008', 'Team leader', null, 'tlider'),
               ('10000000-0000-0000-0000-000000000005', 'Agente de soporte', '10000000-0000-0000-0000-000000000008', 'aagente'),
               ('10000000-0000-0000-0000-000000000004', 'Agente de soporte', '10000000-0000-0000-0000-000000000008', 'ddoble'))
       v(usuario, puesto, coordinador, alias)
  join public.puestos p on p.nombre = v.puesto and p.organizacion_id = current_setting('dev.austral')::uuid
  join public.equipos e on e.servicio_id = current_setting('dev.clinica')::uuid and e.nombre = 'Equipo mañana';
insert into public.certificaciones_persona (organizacion_id, usuario_id, nombre, emisor, fecha, vence) values
  (current_setting('dev.austral')::uuid, '10000000-0000-0000-0000-000000000008', 'ITIL 4 Foundation', 'Ente certificador ficticio', current_date - 1100, current_date - 5),
  (current_setting('dev.austral')::uuid, '10000000-0000-0000-0000-000000000005', 'Atención al cliente nivel 1', 'Instituto ficticio', current_date - 340, current_date + 20),
  (current_setting('dev.austral')::uuid, '10000000-0000-0000-0000-000000000004', 'Primeros auxilios informáticos', 'Instituto ficticio', current_date - 90, null);

select pg_temp.como('10000000-0000-0000-0000-000000000008');  -- El líder evalúa a su equipo
insert into public.eval_competencias (organizacion_id, usuario_id, competencia_id, nivel_actual, fecha, comentario)
select current_setting('dev.austral')::uuid, '10000000-0000-0000-0000-000000000005', c.id, v.nivel, current_date - 7, v.comentario
  from (values ('Atención al usuario', 3, 'Muy buen trato con admisión'), ('Gestión de incidentes', 1, 'Le falta priorizar')) v(competencia, nivel, comentario)
  join public.competencias c on c.nombre = v.competencia and c.organizacion_id = current_setting('dev.austral')::uuid;

-- La revisión diaria corre una vez para que los avisos de certificaciones ya estén.
select set_config('request.jwt.claims', '', true);
select app.revision_diaria();

-- Boreal: un servicio, para comprobar a mano que no se cruza con Austral.
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into public.servicios (organizacion_id, nombre, cliente_nombre)
values (current_setting('dev.boreal')::uuid, 'Mesa de ayuda Puerto Frío', 'Puerto Frío');

select set_config('request.jwt.claims', '', true);
