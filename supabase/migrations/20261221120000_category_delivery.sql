-- Decisión de Alejandro del 21 de diciembre de 2026, a la pregunta «¿Agrego la categoría «Domicilios» con esa regla antes de
-- T092?», literal: «sí, agrega Domicilios antes de T092». Entra la categoría de gasto «Domicilios» (`delivery`): la comida
-- lista pedida por app (Rappi, Didi). El mercado pedido por app sigue en Mercado y salir a comer, en Restaurantes
-- (docs/GLOSSARY.md). Precedente: Oficina y Ropa (20261122120000).
-- Orden: justo después de Restaurantes. Hogar a Servicios suben uno (4 a 9) e Ingresos pasa del 9 al 10 para no empatar con
-- Servicios; Oficina, Ropa y «Otra» conservan 11, 12 y 13, y «Otra» sigue la última. `sort_order` no tiene restricción de
-- unicidad y la app no lo lee (el orden es el de CATEGORY_CATALOG); solo lo comprueba tests/integration/categories.test.ts.
-- Ninguna clave existente cambia y ninguna migración aplicada se edita. La validación de categoría de las funciones de dinero,
-- de presupuestos, de metas y de recurrentes lee esta tabla (JT005, JT221; los recurrentes, al crear y al editar una versión) y
-- las FK (id, kind) de transactions, budgets y capture_presets apuntan a ella: no hay ninguna lista de categorías escrita en
-- SQL que tocar.
-- Orden de despliegue: esta migración antes que la app. La app anterior no lee la tabla de categorías y no puede crear un
-- gasto en `delivery` (su catálogo no la tiene), así que la fila nueva no la afecta.
-- Aplicación: las tres sentencias van en una sola transacción. Después se comprueban las 13 filas y su orden:
--   select id, kind, sort_order from juntia_data.categories order by sort_order;
--   (market 1, restaurants 2, delivery 3, home 4, transport 5, health 6, entertainment 7, shopping 8, services 9, income 10,
--   office 11, clothing 12, other 13; sin empates).
-- Reversión. Volver a la app anterior en Vercel también exige reclasificar antes los gastos en `delivery`: la app anterior no
-- conoce la clave. Solo se borra la fila si ningún gasto, presupuesto, atajo ni recurrente usa `delivery`. Las FK lo impiden en los tres primeros;
-- las versiones de recurrentes no tienen FK de categoría, así que antes hay que comprobarlas a mano
-- (select 1 from juntia_data.recurring_rule_versions where category_id='delivery'):
--   delete from juntia_data.categories where id='delivery';
--   update juntia_data.categories set sort_order=sort_order-1 where id in ('home','transport','health','entertainment','shopping','services');
--   update juntia_data.categories set sort_order=9 where id='income';
--   delete from supabase_migrations.schema_migrations where version='20261221120000';
-- todo en una sola transacción, y después la app anterior. Con datos en `delivery`, primero reclasificarlos (otra decisión).
insert into juntia_data.categories(id,kind,sort_order) values('delivery','expense',3);
update juntia_data.categories set sort_order=sort_order+1 where id in ('home','transport','health','entertainment','shopping','services');
update juntia_data.categories set sort_order=10 where id='income';
