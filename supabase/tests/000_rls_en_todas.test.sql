-- Regla del proyecto: RLS activado en todas las tablas del esquema public y app.
-- Esta prueba queda en verde con 0 tablas y se vuelve estricta a medida que se agregan.
begin;
select plan(1);

select is(
  (select count(*)::int
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p')
      and n.nspname in ('public', 'app')
      and not c.relrowsecurity),
  0,
  'Todas las tablas de public y app tienen RLS activado'
);

select * from finish();
rollback;
