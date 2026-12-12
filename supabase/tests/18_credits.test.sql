-- 009 · Créditos y deudas · pgTAP del cálculo y de las escrituras (PR A, T007). ADR-022 §3 a §5 y «Evidencia»;
-- contracts/casos-sinteticos.md (S1 a S8, copiados de src/domain/golden/credits.ts, las MISMAS cifras que el dominio);
-- F178-01 (la base es la autoridad: recalcula la tabla completa y rechaza sin escribir) y F178-02 (idempotencia primero).
-- Parte 1, el cálculo como dueño: credit_schedule y credit_validate. Parte 2, las escrituras por los envoltorios public
-- como authenticated, con el reloj real; incluye las llamadas directas a la RPC que el servidor no habría dejado pasar.
-- Ana y Bruno forman la pareja; Carla no tiene pareja. Fechas de los casos: inicio el 10 de enero de 2010, día de pago 10.
-- Todo ficticio. Escrita en rojo antes de la migración (T009). Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0090000-0000-4000-8000-0000000000e1','ana.creditos@seed.test');
select tests.create_user('b0090000-0000-4000-8000-0000000000e2','bruno.creditos@seed.test');
select tests.create_user('c0090000-0000-4000-8000-0000000000e3','carla.creditos@seed.test');
select tests.seed_couple('90090000-0000-4000-8000-0000000000e0','a0090000-0000-4000-8000-0000000000e1','b0090000-0000-4000-8000-0000000000e2');

-- =====================================================================================================================
-- Auxiliares de los casos (pesos; la base guarda minor = pesos × 100).
-- =====================================================================================================================
create function pg_temp.due(k integer) returns date language sql immutable return ('2010-02-10'::date+make_interval(months=>k-1))::date;
create function pg_temp.after(k integer) returns date language sql immutable return pg_temp.due(k)+1;
create function pg_temp.credit(p_principal bigint,p_term integer,p_inst bigint,p_ea integer default 108000,p_e18 numeric default 8583006947708344,
 p_kind text default 'disbursement') returns jsonb language sql immutable
 return jsonb_build_object('id','c0090000-0000-4000-8000-0000000000ff','start_kind',p_kind,'start_date','2010-01-10','principal_minor',p_principal*100,
  'rate_ea_millionths',p_ea,'rate_monthly_e18',p_e18,'installment_minor',p_inst*100,'term_months',p_term,'first_due_date','2010-02-10','pay_day',10);
create sequence pg_temp.evseq;
create function pg_temp.ev(p_kind text,p_date date,p_pesos bigint,p_mode text default null,p_anchor boolean default null,p_remaining integer default null) returns jsonb
 language sql return jsonb_build_object('id',gen_random_uuid(),'kind',p_kind,'effective_date',p_date,'amount_minor',p_pesos*100,'prepayment_mode',p_mode,
  'is_anchor',p_anchor,'remaining_months',p_remaining,'created_at','2020-01-01 00:00:00+00'::timestamptz+make_interval(secs=>nextval('pg_temp.evseq')),'voided_at',null);
create function pg_temp.r(s jsonb,n integer) returns jsonb language sql immutable
 return (select jsonb_build_object('interest',x->'interest','principal',x->'principal','payment',x->'payment','balance_after',x->'balance_after')
  from jsonb_array_elements(s->'rows') x where x->>'kind'='installment' and (x->>'n')::integer=n);
create function pg_temp.x(i bigint,p bigint,pay bigint,bal bigint) returns jsonb language sql immutable
 return jsonb_build_object('interest',i,'principal',p,'payment',pay,'balance_after',bal);
create function pg_temp.tot(s jsonb,f text default 'interest') returns numeric language sql immutable
 return (select coalesce(sum((x->>f)::numeric),0) from jsonb_array_elements(s->'rows') x where x->>'kind'='installment');

create temp table sc(name text primary key,s jsonb);
insert into sc values
 ('S1',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),'[]')),
 ('S2',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment',pg_temp.after(24),4000000,'term')))),
 ('S2same',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment',pg_temp.due(24),4000000,'term')))),
 ('S3',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment',pg_temp.after(24),4000000,'installment')))),
 ('S4a',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1123358),jsonb_build_array(pg_temp.ev('insurance','2010-01-10',85000),
   pg_temp.ev('insurance',pg_temp.after(12),92000),pg_temp.ev('installment',pg_temp.after(12),1130358)))),
 ('S4b',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1123358),jsonb_build_array(pg_temp.ev('insurance','2010-01-10',85000),
   pg_temp.ev('insurance',pg_temp.after(12),92000)))),
 ('S9',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment',pg_temp.due(24),4000000,'term'),
   pg_temp.ev('prepayment',pg_temp.due(36),3000000,'installment')))),
 ('S5',juntia_private.credit_schedule(pg_temp.credit(60000000,96,919990,p_kind=>'anchor'),'[]')),
 ('S6',juntia_private.credit_schedule(pg_temp.credit(10000000,36,277777,0,0),'[]')),
 ('S7',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('statement',pg_temp.due(60),80000000,null,true,120)))),
 ('S8',juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),
   (select jsonb_agg(pg_temp.ev('prepayment',pg_temp.after(k),300000,'term') order by k) from generate_series(24,122) k)));
create function pg_temp.s(n text) returns jsonb language sql stable return (select s from sc where name=n);

-- =====================================================================================================================
-- Parte 1 · S1 a S8 al peso (ADR-022 «Evidencia»). Si una cifra no coincide, es el algoritmo: va al gestor.
-- =====================================================================================================================
select is(s->'violation','null'::jsonb,'casos · '||name||' sin violación') from sc order by name;

select is(pg_temp.r(pg_temp.s('S1'),x.n),x.e,'S1 · cuota '||x.n) from (values
 (1,pg_temp.x(815386,222972,1038358,94777028)),(2,pg_temp.x(813472,224886,1038358,94552142)),(24,pg_temp.x(766952,271406,1038358,89085668)),
 (25,pg_temp.x(764623,273735,1038358,88811933)),(179,pg_temp.x(17597,1020761,1038358,1029451)),(180,pg_temp.x(8836,1029451,1038287,0))) x(n,e);
select is((pg_temp.s('S1')->>'installment_count')::integer,180,'S1 · 180 cuotas');
select is(pg_temp.tot(pg_temp.s('S1')),91904369::numeric,'S1 · interés total');
select is(pg_temp.tot(pg_temp.s('S1'),'principal'),95000000::numeric,'S1 · capital total');
select is(juntia_private.credit_theoretical(95000000,180,8583006947708344),1038358::numeric,'S1 · la cuota teórica');

select is(pg_temp.r(pg_temp.s('S2'),x.n),x.e,'S2 · cuota '||x.n) from (values
 (24,pg_temp.x(766952,271406,1038358,89085668)),(25,pg_temp.x(730291,308067,1038358,84777601)),
 (166,pg_temp.x(10371,1027987,1038358,180351)),(167,pg_temp.x(1548,180351,181899,0))) x(n,e);
select is((select (x->>'balance_after')::numeric from jsonb_array_elements(pg_temp.s('S2')->'rows') x where x->>'kind'='prepayment'),85085668::numeric,'S2 · saldo tras el abono');
select is((pg_temp.s('S2')->>'installment_count')::integer,167,'S2 · 167 cuotas');
select is(pg_temp.tot(pg_temp.s('S2')),81549327::numeric,'S2 · interés total (ahorro 10.355.042 frente a S1)');
select is(pg_temp.tot(pg_temp.s('S2'),'principal'),91000000::numeric,'S2 · capital pagado en cuotas');
select is(pg_temp.tot(pg_temp.s('S2same')),81549327::numeric,'S2 · el abono el mismo día del vencimiento va después de la cuota: el interés de S2');
select is((pg_temp.s('S2same')->>'installment_count')::integer,167,'S2 · el mismo día, también 167 cuotas');
select is(pg_temp.r(pg_temp.s('S2same'),25),pg_temp.r(pg_temp.s('S2'),25),'S2 · mismo día o día siguiente, la cuota 25 es la misma');

select is(pg_temp.r(pg_temp.s('S3'),x.n),x.e,'S3 · cuota '||x.n) from (values
 (25,pg_temp.x(730291,261444,991735,84824224)),(26,pg_temp.x(728047,263688,991735,84560536)),
 (179,pg_temp.x(16807,974928,991735,983262)),(180,pg_temp.x(8439,983262,991701,0))) x(n,e);
select is((pg_temp.s('S3')->>'final_installment')::numeric,991735::numeric,'S3 · la cuota nueva');
select is((pg_temp.s('S3')->>'installment_count')::integer,180,'S3 · 180 cuotas');
-- S9 (corrección de PR B): «cuota» después de «plazo» reparte el saldo en las cuotas que le quedan a la tabla VIGENTE
-- (S2 termina en la 167: quedan 131 tras la 36), no en las del plazo original; el tramo nuevo termina en la 167.
select is((pg_temp.s('S9')->>'tramo_months')::integer,131,'S9 · la cuota se recalcula sobre las 131 cuotas de la tabla vigente');
select is((pg_temp.s('S9')->>'installment_count')::integer,167,'S9 · 167 cuotas: un abono «cuota» no alarga la tabla');
select is(pg_temp.r(pg_temp.s('S9'),x.n),x.e,'S9 · cuota '||x.n) from (values
 (24,pg_temp.x(766952,271406,1038358,89085668)),(25,pg_temp.x(730291,308067,1038358,84777601)),(36,pg_temp.x(699924,338434,1038358,81209257)),
 (37,pg_temp.x(671271,325298,996569,77883959)),(38,pg_temp.x(668479,328090,996569,77555869)),(166,pg_temp.x(16889,979680,996569,988024)),
 (167,pg_temp.x(8480,988024,996504,0))) x(n,e);
select is((pg_temp.s('S9')->>'final_installment')::numeric,996569::numeric,'S9 · la cuota nueva');
select is(pg_temp.tot(pg_temp.s('S9')),79931362::numeric,'S9 · interés total');
select is(pg_temp.tot(pg_temp.s('S2'))-pg_temp.tot(pg_temp.s('S9')),1617965::numeric,'S9 · ahorro frente a S2, positivo');
select is(pg_temp.tot(pg_temp.s('S9'),'principal'),88000000::numeric,'S9 · capital amortizado');
select is(pg_temp.tot(pg_temp.s('S3')),88631218::numeric,'S3 · interés total (ahorro 3.273.151)');
select is(juntia_private.credit_theoretical(85085668,156,8583006947708344),991735::numeric,'S3 · la teórica sobre el saldo y 156 cuotas');

select is(pg_temp.r(pg_temp.s('S4a'),x.n),pg_temp.r(pg_temp.s('S1'),x.n),'S4a · la parte de capital e interés es la de S1, cuota '||x.n)
 from unnest(array[1,12,13,24,180]) x(n);
select is(pg_temp.tot(pg_temp.s('S4a')),91904369::numeric,'S4a · interés total de S1');
select is(pg_temp.tot(pg_temp.s('S4a'),'insurance'),16476000::numeric,'S4a · seguros totales');
select is(pg_temp.r(pg_temp.s('S4b'),x.n),x.e,'S4b · cuota '||x.n) from (values
 (24,pg_temp.x(767642,263716,1031358,89173746)),(180,pg_temp.x(31006,3612502,3643508,0))) x(n,e);
select is(pg_temp.tot(pg_temp.s('S4b')),93340590::numeric,'S4b · interés total');

select is(pg_temp.r(pg_temp.s('S5'),x.n),x.e,'S5 · cuota '||x.n) from (values
 (1,pg_temp.x(514980,405010,919990,59594990)),(95,pg_temp.x(15591,904399,919990,912094)),(96,pg_temp.x(7829,912094,919923,0))) x(n,e);
select is(pg_temp.tot(pg_temp.s('S5')),28318973::numeric,'S5 · interés total');
select is(juntia_private.credit_theoretical(60000000,96,8583006947708344),919990::numeric,'S5 · la teórica');

select is((pg_temp.r(pg_temp.s('S6'),36)->>'payment')::numeric,277805::numeric,'S6 · la última cuota');
select is(pg_temp.tot(pg_temp.s('S6')),0::numeric,'S6 · sin interés');
select is((pg_temp.s('S6')->>'installment_count')::integer,36,'S6 · 36 cuotas');
select is(juntia_private.credit_theoretical(10000000,36,0),277777::numeric,'S6 · ⌊P / n⌋');

select is(pg_temp.r(pg_temp.s('S7'),x.n),x.e,'S7 · cuota '||x.n) from (values
 (60,pg_temp.x(669178,369180,1038358,77596277)),(61,pg_temp.x(686641,351717,1038358,79648283)),(62,pg_temp.x(683622,354736,1038358,79293547)),
 (179,pg_temp.x(74156,964202,1038358,7675615)),(180,pg_temp.x(65880,7675615,7741495,0))) x(n,e);
select is((select jsonb_build_object('before',x->'calculated_before','difference',x->'difference') from jsonb_array_elements(pg_temp.s('S7')->'rows') x where x->>'kind'='anchor'),
 jsonb_build_object('before',77596277,'difference',2403723),'S7 · el ancla muestra el saldo calculado y la diferencia');
select is(juntia_private.credit_theoretical((pg_temp.s('S7')->>'tramo_balance')::numeric,(pg_temp.s('S7')->>'tramo_months')::integer,8583006947708344),
 1070523::numeric,'S7 · la teórica del tramo tras el ancla');

-- F180-01: FR-025 también en la última cuota. $95.000.000 con 1 cuota y una de $100.000 (interés de $815.386): rechazo;
-- con la cuota de S1, la última absorbe saldo e interés.
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,1,100000,p_kind=>'anchor'),'[]')->>'violation','installment_below_interest',
 'F180-01 · última cuota menor que el interés → rechazo');
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('statement',pg_temp.due(60),80000000,null,true,1),
 pg_temp.ev('installment',pg_temp.due(60),600000)))->>'violation','installment_below_interest','F180-01 · tras un ancla con 1 cuota, la misma regla');
select is(pg_temp.r(juntia_private.credit_schedule(pg_temp.credit(95000000,1,1038358,p_kind=>'anchor'),'[]'),1),pg_temp.x(815386,95000000,95815386,0),
 'F180-01 · la última sigue absorbiendo el residuo');

-- F180-02: la tabla se saldó tras la cuota 30 y un ancla en la 60 trae $80.000.000 y 120 cuotas: el tramo nuevo empieza
-- en la 61, después del extracto, y sigue como S7; ninguna cuota entre la 31 y la 60.
create temp table f02 as select juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(
 pg_temp.ev('prepayment',pg_temp.after(30),87407609,'term'),pg_temp.ev('statement',pg_temp.due(60),80000000,null,true,120))) s;
select is((select s->>'violation' from f02),null,'F180-02 · la tabla es válida');
select is((select jsonb_build_object('before',x->'calculated_before','after',x->'balance_after') from f02,jsonb_array_elements(s->'rows') x where x->>'kind'='anchor'),
 jsonb_build_object('before',0,'after',80000000),'F180-02 · el saldo exacto en la fecha del ancla');
select is((select min((x->>'n')::integer) from f02,jsonb_array_elements(s->'rows') x where x->>'kind'='installment' and (x->>'n')::integer>30),61,
 'F180-02 · la primera cuota del tramo nuevo es la 61');
select is((select count(*) from f02,jsonb_array_elements(s->'rows') x where x->>'kind'='installment' and (x->>'due_date')::date between pg_temp.after(30) and pg_temp.due(60)),
 0::bigint,'F180-02 · ninguna cuota inventada antes del extracto');
select ok((select bool_and(d>p) from (select (x->>'due_date')::date d,lag((x->>'due_date')::date) over (order by o) p
 from f02,jsonb_array_elements(s->'rows') with ordinality t(x,o) where x->>'kind'='installment') y where p is not null),'F180-02 · las cuotas en orden cronológico');
select is(pg_temp.r((select s from f02),x.n),x.e,'F180-02 · cuota '||x.n||', la de S7') from (values
 (61,pg_temp.x(686641,351717,1038358,79648283)),(62,pg_temp.x(683622,354736,1038358,79293547)),
 (179,pg_temp.x(74156,964202,1038358,7675615)),(180,pg_temp.x(65880,7675615,7741495,0))) x(n,e);
select is((select (s->>'installment_count')::integer from f02),150,'F180-02 · 30 cuotas antes y 120 del tramo nuevo');

-- R4 entre clases (revisión del PR #180): el caso de determinismo de schedule.test.ts, con las mismas cifras. Ancla de
-- $85.000.000 con 150 cuotas, cuota de $1.050.000 y abono de $1.000.000, los tres en due(30): todos después de la cuota 30;
-- el extracto, luego la cuota y al final el abono, en el orden que lleguen. La cuota 31, la del dominio.
create temp table r4 as select x.name,juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),x.e) s from (values
 ('aip',jsonb_build_array(pg_temp.ev('statement',pg_temp.due(30),85000000,null,true,150),pg_temp.ev('installment',pg_temp.due(30),1050000),
   pg_temp.ev('prepayment',pg_temp.due(30),1000000,'term'))),
 ('pia',jsonb_build_array(pg_temp.ev('prepayment',pg_temp.due(30),1000000,'term'),pg_temp.ev('installment',pg_temp.due(30),1050000),
   pg_temp.ev('statement',pg_temp.due(30),85000000,null,true,150)))) x(name,e);
select is((select s->>'violation' from r4 where name='aip'),null,'R4 · la tabla es válida');
select is((select pg_temp.r(s,30) from r4 where name='aip'),pg_temp.x(752672,285686,1038358,87407609),'R4 · la cuota 30, antes de los tres eventos');
select is((select pg_temp.r(s,31) from r4 where name='aip'),pg_temp.x(720973,329027,1050000,83670973),'R4 · la cuota 31, la del dominio (ancla, cuota nueva, abono)');
select is((select array_agg(x->>'kind' order by o) from r4,jsonb_array_elements(s->'rows') with ordinality t(x,o) where name='aip' and x->>'kind'<>'installment'),
 array['anchor','prepayment'],'R4 · el ancla antes que el abono');
select is((select pg_temp.r(s,31) from r4 where name='pia'),(select pg_temp.r(s,31) from r4 where name='aip'),'R4 · el mismo resultado con los eventos en otro orden');
select is((select (s->>'installment_count')::integer from r4 where name='pia'),166,'R4 · 166 cuotas en los dos órdenes');

select is(pg_temp.r(pg_temp.s('S8'),x.n),x.e,'S8 · cuota '||x.n) from (values
 (25,pg_temp.x(762048,276310,1038358,88509358)),(122,pg_temp.x(18018,1020340,1038358,1078889)),(123,pg_temp.x(6685,778889,785574,0))) x(n,e);
select is((pg_temp.s('S8')->>'installment_count')::integer,123,'S8 · 123 cuotas');
select is((select count(*) from jsonb_array_elements(pg_temp.s('S8')->'rows') x where x->>'kind'='prepayment'),99::bigint,'S8 · 99 abonos');
select is(pg_temp.tot(pg_temp.s('S8')),62165250::numeric,'S8 · interés total (ahorro 29.739.119)');

-- La validación sobre la tabla completa (FR-034, F178-01): el abono que salda tras la cuota 30 y, después, un abono con
-- fecha pasada tras la cuota 24 que deja el posterior por encima del saldo.
create temp table payoff as select pg_temp.ev('prepayment',pg_temp.after(30),87407609,'term') as e;
select is((select juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(e))->>'paid_by_event' from payoff),'true','FR-034 · el abono por el saldo salda el crédito');
select is((select juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(e,pg_temp.ev('prepayment',pg_temp.after(24),4000000,'term')))->>'violation' from payoff),
 'prepayment_exceeds_balance','FR-034 · el abono con fecha pasada deja el posterior por encima del saldo');
select is((select juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(e,pg_temp.ev('prepayment',pg_temp.after(24),4000000,'term')||'{"voided_at":"2026-01-01"}'))->>'violation' from payoff),
 null,'FR-034 · un evento anulado no cuenta');
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment',pg_temp.after(30),87407610,'term')))->>'violation',
 'prepayment_exceeds_balance','FR-025 · un abono mayor que el saldo');
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('insurance','2010-01-10',1038359)))->>'violation',
 'insurance_exceeds_installment','FR-025 · seguros mayores que la cuota');
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,180,815386),'[]')->>'violation','installment_below_interest','FR-025 · una cuota que no cubre el interés');
select is(juntia_private.credit_schedule(pg_temp.credit(95000000,180,815387),'[]')->>'violation',null,
 'FR-025 · una cuota que cubre el interés por un peso se acepta: la última cuota del plazo salda el resto');

-- credit_validate: lo que no es la tabla.
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358,108000,8583006947708345),'[]',current_date,null)->>'violation','rate_not_exact','validar · tasa que no es la truncación');
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358)||'{"first_due_date":"2010-02-11"}','[]',current_date,null)->>'violation','first_due_mismatch','validar · primera cuota fuera del día de pago');
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('insurance','2010-01-09',1000)),current_date,null)->>'violation',
 'before_anchor','validar · un evento antes del inicio');
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('prepayment','2026-12-12',1000,'term')),'2026-12-11',null)->>'violation',
 'future_event','validar · un abono con fecha futura');
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('installment','2026-12-12',1038358)),'2026-12-11',null)->>'violation',
 null,'validar · un cambio de cuota futuro sí');
select is(juntia_private.credit_validate(pg_temp.credit(95000000,180,1038358),jsonb_build_array(pg_temp.ev('statement',pg_temp.after(60),80000000,null,true,120),
 pg_temp.ev('prepayment',pg_temp.after(30),1000000,'term')),current_date,pg_temp.after(30))->>'violation','before_anchor','validar · un evento nuevo antes del último ancla');

-- =====================================================================================================================
-- Parte 2 · Las escrituras por la API, como authenticated.
-- =====================================================================================================================
create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create function pg_temp.call(q text) returns jsonb language plpgsql as $$
declare r jsonb; begin execute q into r; return r; end $$;
create temp table k(name text primary key,id uuid);
grant execute on function pg_temp.err(text),pg_temp.call(text),pg_temp.due(integer),pg_temp.after(integer) to authenticated;
grant select,insert on k to authenticated;
create temp view v_cr as select * from juntia_data.credits;
create temp view v_ev as select * from juntia_data.credit_events;
create temp view v_au as select * from juntia_data.audit_events where entity_type in ('credit','credit_event');
grant select on v_cr,v_ev to authenticated;
create function pg_temp.id(n text) returns uuid language sql stable return (select id from k where name=n);
create function pg_temp.ver(n text) returns integer language sql stable return (select version from juntia_data.credits where id=pg_temp.id(n));
grant execute on function pg_temp.id(text),pg_temp.ver(text) to authenticated;
-- S1 por la API: la cuota y el plazo llegan resueltos; la tasa mensual, como texto.
create function pg_temp.create_s1(p_key text,p_ctx text,p_name text,p_e18 text default '8583006947708344',p_first date default '2010-02-10',p_ins text default null) returns text language sql
 return format($q$select public.create_credit(%L,%L,%L,null,'disbursement','2010-01-10','9500000000',108000,%L,'103835800',180,%L,10,%s)$q$,
  p_key,p_ctx,p_name,p_e18,p_first,coalesce(quote_literal(p_ins),'null'));
create function pg_temp.rec(p_key text,p_credit text,p_ver integer,p_kind text,p_date date,p_minor text,p_mode text default null,p_anchor boolean default null,p_rem integer default null)
 returns text language sql
 return format($q$select public.credit_record_event(%L,%L,%s,%L,%L,%L,%L,%L,%L)$q$,p_key,pg_temp.id(p_credit),coalesce(p_ver::text,'null'),p_kind,p_date,p_minor,p_mode,p_anchor,p_rem);
grant execute on function pg_temp.create_s1(text,text,text,text,date,text),pg_temp.rec(text,text,integer,text,date,text,text,boolean,integer) to authenticated;
-- Lo que hay escrito de un crédito: versión, eventos (con los anulados) y auditoría. Para «rechaza sin escribir».
create function pg_temp.footprint(n text) returns jsonb language sql stable
 return jsonb_build_object('version',pg_temp.ver(n),'events',(select count(*) from juntia_data.credit_events where credit_id=pg_temp.id(n)),
  'voided',(select count(*) from juntia_data.credit_events where credit_id=pg_temp.id(n) and voided_at is not null),
  'audit',(select count(*) from juntia_data.audit_events where entity_id=pg_temp.id(n) or ("after"->>'credit_id')::uuid=pg_temp.id(n)),
  'status',(select status from juntia_data.credits where id=pg_temp.id(n)));

-- Crear (FR-010), la forma y la tasa (§5).
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
insert into k select 'S1',(pg_temp.call(pg_temp.create_s1('22222222-0009-4000-8000-000000000001','me','Hipoteca'))->>'credit_id')::uuid;
select is(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000002','me','Mal','8583006947708345')),'JT704|creditInvalid|rate_not_exact',
 'crear · la base rechaza una tasa mensual que no es la truncación exacta');
select is(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000003','me','Mal','8583006947708344','2010-02-11')),'JT704|creditInvalid|first_due_mismatch',
 'crear · la primera cuota en el día de pago');
select is(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000004','me','Mal','8,58')),'JT704|creditInvalid|shape','crear · la tasa como texto de dígitos');
select is(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000005','me','Mal',p_ins=>'103835900')),'JT707|creditInsuranceExceedsInstallment|',
 'crear · seguros mayores que la cuota (FR-025)');
select is(pg_temp.err(format($q$select public.create_credit('22222222-0009-4000-8000-000000000006','me','Mal',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','81538600',180,'2010-02-10',10)$q$)),'JT706|creditInstallmentBelowInterest|','crear · una cuota que no cubre el interés (FR-025)');
select is(pg_temp.err(format($q$select public.create_credit('22222222-0009-4000-8000-000000000008','me','Mal',null,'anchor','2010-01-10','9500000000',108000,
 '8583006947708344','10000000',1,'2010-02-10',10)$q$)),'JT706|creditInstallmentBelowInterest|','F180-01 · RPC directa: 1 cuota de $100.000 sobre $95.000.000');
select is(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000007','us','Nada')),'ok','crear · Ana en Nosotros con la pareja activa');
reset role;
select is((select jsonb_build_object('owner',owner_user_id,'group',group_id,'principal',principal_minor,'installment',installment_minor,'e18',rate_monthly_e18::text,
  'status',status,'version',version,'algorithm',algorithm_version) from v_cr where id=pg_temp.id('S1')),
 jsonb_build_object('owner','a0090000-0000-4000-8000-0000000000e1','group',null,'principal',9500000000,'installment',103835800,'e18','8583006947708344',
  'status','active','version',1,'algorithm',1),'crear · la fila de S1');
select is((select count(*) from v_cr where name='Mal'),0::bigint,'crear · ningún rechazo escribió');
select is((select jsonb_agg(jsonb_build_object('percent',s.percent,'order',m.join_order) order by m.join_order) from juntia_data.credit_shares s
  join juntia_data.credits c on c.id=s.credit_id join juntia_data.group_members m on m.group_id=c.group_id and m.user_id=s.user_id where c.name='Nada'),
 '[{"order":1,"percent":50},{"order":2,"percent":50}]'::jsonb,'crear · Nosotros con la responsabilidad 50/50 por omisión (FR-075)');
select is((select jsonb_build_object('action',action,'visible',visible_to_user_id) from v_au where entity_id=pg_temp.id('S1')),
 jsonb_build_object('action','create','visible','a0090000-0000-4000-8000-0000000000e1'),'auditoría · crear, visible para la dueña');

-- Idempotencia (F178-02): antes de cualquier validación.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.call(pg_temp.create_s1('22222222-0009-4000-8000-000000000001','me','Hipoteca'))->>'status','completed','idempotencia · misma clave y carga → completed');
select is(split_part(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000001','me','Otra')),'|',1),'JT008','idempotencia · misma clave, otra carga');
reset role;
select is((select count(*) from v_cr where owner_user_id='a0090000-0000-4000-8000-0000000000e1'),1::bigint,'idempotencia · un solo crédito');

-- Registrar eventos y versión (ADR-022 §5).
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000010','S1',7,'insurance','2010-01-10','0')),'JT702|creditVersionConflict|1','versión · vieja → JT702 con la actual');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000011','S1',null,'insurance','2010-01-10','0')),'JT702|creditVersionConflict|1','versión · ausente → JT702');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000012','S1',1,'prepayment',pg_temp.after(24),'400000000')),'JT704|creditInvalid|shape','forma · abono sin modo');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000013','S1',1,'prepayment',pg_temp.after(24),'400000050','term')),'JT704|creditInvalid|amount','forma · pesos enteros');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000014','S1',1,'prepayment',((clock_timestamp() at time zone 'America/Bogota')::date+1),'100000','term')),
 'JT708|creditEventInFuture|','abono · con fecha futura → JT708');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000015','S1',1,'prepayment','2010-01-09','100000','term')),'JT709|creditEventBeforeAnchor|','abono · antes del inicio → JT709');
select is(pg_temp.call(pg_temp.rec('22222222-0009-4000-8000-000000000016','S1',1,'prepayment',pg_temp.after(30),'8740760900','term'))->>'credit_status','paid',
 'FR-034 · el abono por el saldo tras la cuota 30 salda el crédito');
reset role;
select is((select jsonb_build_object('status',status,'paid',paid_at is not null,'version',version) from v_cr where id=pg_temp.id('S1')),
 jsonb_build_object('status','paid','paid',true,'version',2),'FR-034 · pagado, versión 2');
select is((select jsonb_build_object('action',action,'kind',"after"->>'kind','version',"after"->'version','status',"after"->>'status') from v_au where entity_type='credit_event'),
 jsonb_build_object('action','create','kind','prepayment','version',2,'status','paid'),'auditoría · el evento, con la versión y el estado');

-- La respuesta perdida (F178-02): el reintento del abono que saldó recibe su resultado guardado, no un rechazo.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is((select jsonb_build_object('status',r->>'status','credit_status',r->>'credit_status','version',r->'version')
  from pg_temp.call(pg_temp.rec('22222222-0009-4000-8000-000000000016','S1',1,'prepayment',pg_temp.after(30),'8740760900','term')) r),
 jsonb_build_object('status','completed','credit_status','paid','version',2),'idempotencia · el reintento del pago recibe el resultado original');
reset role;
create temp table fp as select pg_temp.footprint('S1') as f;

-- Llamadas directas a la RPC (F178-01): la base rechaza sin escribir lo que el servidor no habría enviado.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000020','S1',2,'prepayment',pg_temp.after(24),'400000000','term')),
 'JT705|creditPrepaymentExceedsBalance|','RPC directa · un abono con fecha pasada que deja el posterior por encima del saldo');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000021','S1',2,'prepayment',pg_temp.after(31),'100','term')),
 'JT705|creditPrepaymentExceedsBalance|','RPC directa · un abono sobre un crédito saldado');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000022','S1',2,'insurance','2010-01-10','103835900')),
 'JT707|creditInsuranceExceedsInstallment|','RPC directa · seguros mayores que la cuota');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000023','S1',2,'installment',pg_temp.after(1),'50000000')),
 'JT706|creditInstallmentBelowInterest|','RPC directa · una cuota del banco que no cubre el interés');
reset role;
select is(pg_temp.footprint('S1'),(select f from fp),'RPC directa · nada escrito: versión, eventos, auditoría y estado iguales');
select is((select count(*) from juntia_data.idempotency_records where idempotency_key::text like '22222222-0009-4000-8000-00000000002%'),0::bigint,
 'RPC directa · ni siquiera la clave queda guardada (la transacción se deshizo)');

-- Anular (FR-032): el abono que saldó vuelve a contar como no hecho; el crédito vuelve a activo.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.call(format($q$select public.void_credit_event('22222222-0009-4000-8000-000000000030',%L,2,%L)$q$,pg_temp.id('S1'),
  (select id from v_ev where credit_id=pg_temp.id('S1') and kind='prepayment')))->>'credit_status','active','anular · el pago deja de contar');
select is(pg_temp.err(format($q$select public.void_credit_event('22222222-0009-4000-8000-000000000031',%L,3,%L)$q$,pg_temp.id('S1'),
  (select id from v_ev where credit_id=pg_temp.id('S1') and kind='prepayment'))),'JT711|creditEventAlreadyVoided|','anular · dos veces → JT711');
select is(pg_temp.err(format($q$select public.void_credit_event('22222222-0009-4000-8000-000000000032',%L,3,gen_random_uuid())$q$,pg_temp.id('S1'))),
 'JT710|creditEventNotFound|','anular · un evento que no existe → JT710');
-- Un ancla (S7) y, después, un evento antes de ella → JT709.
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000033','S1',3,'statement',pg_temp.after(60),'8000000000',null,true,120)),'ok','ancla · el saldo del extracto tras la cuota 60');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000034','S1',4,'prepayment',pg_temp.after(30),'100000','term')),'JT709|creditEventBeforeAnchor|',
 'ancla · un evento nuevo antes del último punto de partida → JT709');
-- Editar las condiciones (§4): versión + 1 y la tabla completa recalculada con los eventos existentes.
select is(pg_temp.err(format($q$select public.update_credit('22222222-0009-4000-8000-000000000035',%L,4,'Hipoteca de la casa',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10)$q$,pg_temp.id('S1'))),'ok','editar · nombre, versión 5');
select is(pg_temp.err(format($q$select public.update_credit('22222222-0009-4000-8000-000000000036',%L,5,'Hipoteca',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','50000000',180,'2010-02-10',10)$q$,pg_temp.id('S1'))),'JT706|creditInstallmentBelowInterest|','editar · una cuota que no cubre el interés');
select is(pg_temp.err(format($q$select public.archive_credit('22222222-0009-4000-8000-000000000037',%L,5)$q$,pg_temp.id('S1'))),'ok','archivar');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000038','S1',6,'insurance','2010-01-10','0')),'JT703|creditArchived|','archivado · no admite escrituras');
reset role;
select is((select jsonb_build_object('version',version,'status',status,'name',name) from v_cr where id=pg_temp.id('S1')),
 jsonb_build_object('version',6,'status','archived','name','Hipoteca de la casa'),'versión · una por escritura, sin saltos');
select is((select count(*) from v_au where entity_id=pg_temp.id('S1') or ("after"->>'credit_id')::uuid=pg_temp.id('S1')),6::bigint,'auditoría · un evento por escritura');

-- FR-034 en la base, al anular y al editar (revisión del PR #180): llamadas directas, sin la acción. Anular un ancla de la
-- que depende un abono posterior, y bajar el capital con el abono de la cuota 30 vigente, dejan ese abono por encima del
-- saldo: JT705 y nada escrito. Y el seguro inicial, en las condiciones: editar las fechas lo lleva consigo.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
insert into k select 'A34',(pg_temp.call(pg_temp.create_s1('22222222-0009-4000-8000-0000000000a0','me','Ancla de la que depende un abono'))->>'credit_id')::uuid;
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-0000000000a1','A34',1,'statement',pg_temp.after(20),'9500000000',null,true,160)),'ok',
 'FR-034 · ancla de $95.000.000 tras la cuota 20, por encima de lo calculado');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-0000000000a2','A34',2,'prepayment',pg_temp.after(30),'8900000000','term')),'ok',
 'FR-034 · un abono de $89.000.000 tras la cuota 30, válido solo con el ancla');
reset role;
create temp table fp34 as select pg_temp.footprint('A34') as f;
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($q$select public.void_credit_event('22222222-0009-4000-8000-0000000000a3',%L,3,%L)$q$,pg_temp.id('A34'),
  (select id from v_ev where credit_id=pg_temp.id('A34') and kind='statement'))),'JT705|creditPrepaymentExceedsBalance|',
 'FR-034 · RPC directa: anular el ancla deja el abono posterior por encima del saldo → JT705');
reset role;
select is(pg_temp.footprint('A34'),(select f from fp34),'FR-034 · anular rechazado: nada escrito');

select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
insert into k select 'E34',(pg_temp.call(pg_temp.create_s1('22222222-0009-4000-8000-0000000000a4','me','Capital con abono vigente'))->>'credit_id')::uuid;
select is(pg_temp.call(pg_temp.rec('22222222-0009-4000-8000-0000000000a5','E34',1,'prepayment',pg_temp.after(30),'8740760900','term'))->>'credit_status','paid',
 'FR-034 · el abono por el saldo tras la cuota 30, vigente');
reset role;
create temp table fpe34 as select pg_temp.footprint('E34') as f;
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($q$select public.update_credit('22222222-0009-4000-8000-0000000000a6',%L,2,'Capital con abono vigente',null,'disbursement','2010-01-10',
 '9400000000',108000,'8583006947708344','103835800',180,'2010-02-10',10)$q$,pg_temp.id('E34'))),'JT705|creditPrepaymentExceedsBalance|',
 'FR-034 · RPC directa: bajar el capital con el abono de la cuota 30 vigente → JT705');
reset role;
select is(pg_temp.footprint('E34'),(select f from fpe34),'FR-034 · editar rechazado: nada escrito');

-- El seguro inicial (revisión del PR #180): una columna, no un evento; adelantar el inicio un mes lo lleva a la cuota 1.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000e1');
insert into k select 'S4',(pg_temp.call(pg_temp.create_s1('22222222-0009-4000-8000-0000000000a7','me','Con seguros',p_ins=>'8500000'))->>'credit_id')::uuid;
select is(pg_temp.err(format($q$select public.update_credit('22222222-0009-4000-8000-0000000000a8',%L,1,'Con seguros',null,'disbursement','2009-12-10',
 '9500000000',108000,'8583006947708344','103835800',180,'2010-01-10',10,'8500000')$q$,pg_temp.id('S4'))),'ok','seguro inicial · adelantar el inicio un mes');
reset role;
select is((select jsonb_build_object('insurance',insurance_minor,'start',start_date,'first',first_due_date,'version',version) from v_cr where id=pg_temp.id('S4')),
 jsonb_build_object('insurance',8500000,'start','2009-12-10','first','2010-01-10','version',2),'seguro inicial · en las condiciones, con las fechas nuevas');
select is((select count(*) from v_ev where credit_id=pg_temp.id('S4')),0::bigint,'seguro inicial · ningún evento de seguros');
select is((pg_temp.r(juntia_private.credit_schedule((select to_jsonb(c) from juntia_data.credits c where c.id=pg_temp.id('S4')),'[]'::jsonb),1)->>'payment')::numeric,
 953358::numeric,'seguro inicial · la cuota 1 paga $85.000 de seguros: cuota_ci = 1.038.358 − 85.000');

-- Nosotros: Bruno registra en el crédito compartido; la responsabilidad acordada (FR-075, FR-076).
insert into k select 'us',id from v_cr where name='Nada';
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000e2');
select is(pg_temp.err(pg_temp.rec('22222222-0009-4000-8000-000000000040','us',1,'insurance','2010-01-10','8500000')),'ok','Nosotros · Bruno registra los seguros');
select is(pg_temp.err(format($q$select public.set_credit_shares('22222222-0009-4000-8000-000000000041',%L,2,%L)$q$,pg_temp.id('us'),
 jsonb_build_object('a0090000-0000-4000-8000-0000000000e1',60,'b0090000-0000-4000-8000-0000000000e2',40))),'ok','responsabilidad · 60/40');
select is(pg_temp.err(format($q$select public.set_credit_shares('22222222-0009-4000-8000-000000000042',%L,3,%L)$q$,pg_temp.id('us'),
 jsonb_build_object('a0090000-0000-4000-8000-0000000000e1',70,'b0090000-0000-4000-8000-0000000000e2',40))),'JT713|creditSharesInvalid|','responsabilidad · que no suma 100');
select is(pg_temp.err(format($q$select public.set_credit_shares('22222222-0009-4000-8000-000000000043',%L,3,%L)$q$,pg_temp.id('us'),
 jsonb_build_object('a0090000-0000-4000-8000-0000000000e1',100))),'JT713|creditSharesInvalid|','responsabilidad · una fila por integrante');
select is(pg_temp.err(format($q$select public.set_credit_shares('22222222-0009-4000-8000-000000000044',%L,3,%L)$q$,pg_temp.id('us'),
 jsonb_build_object('a0090000-0000-4000-8000-0000000000e1',60.5,'b0090000-0000-4000-8000-0000000000e2',39.5))),'JT713|creditSharesInvalid|','responsabilidad · enteros');
reset role;
select is((select jsonb_agg(percent order by user_id) from juntia_data.credit_shares where credit_id=pg_temp.id('us')),'[60,40]'::jsonb,'responsabilidad · guardada');
select is((select visible_to_user_id from v_au where entity_type='credit_event' and ("after"->>'credit_id')::uuid=pg_temp.id('us')),null,'auditoría · Nosotros, visible para los dos');

-- Carla, sin pareja: Nosotros → JT105.
select tests.authenticate_as('c0090000-0000-4000-8000-0000000000e3');
select is(split_part(pg_temp.err(pg_temp.create_s1('22222222-0009-4000-8000-000000000050','us','Sin pareja')),'|',1),'JT105','Nosotros · sin pareja activa → JT105');
reset role;

select * from finish();
rollback;
