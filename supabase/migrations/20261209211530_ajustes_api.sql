-- Etapa 1 · Ajustes para la API.
-- servicios.codigo lo completa el trigger app.asignar_codigo; con default '' la API no lo exige
-- en el alta (y los tipos generados lo marcan como opcional).
alter table public.servicios alter column codigo set default '';
