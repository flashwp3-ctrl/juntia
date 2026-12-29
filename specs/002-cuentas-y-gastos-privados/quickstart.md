# Quickstart — trabajar en la 002 sin Docker

Para quien implementa y para quien revisa los PR A–D. **Sin Docker en los
equipos** (decisión 17; ADR-011 §9): nunca se arranca Docker Desktop ni WSL, y
`supabase start` no se ejecuta en un equipo. Requisitos: Node 24, npm 11 y `gh`
con sesión. Para la copia y la restauración, además: herramientas de línea de
comandos de PostgreSQL 17 (y el servidor, para la restauración real) y Gpg4win.

## 1. Bucle local: `verify`

```bash
npm ci
npm run verify
```

Esperado: lint, typecheck, dominio y componentes pasan; las filas de SQL/RLS e
integración dicen «SOLO EN CI — pendiente de resultado · job db» y la de E2E,
«NO APLICABLE» (PR A) o «SOLO EN CI» (desde el PR B). Pegar la salida real en el
PR. **Que `verify` pase no prueba ninguna migración, política ni función**
(ADR-011 §9.8).

## 2. La base de datos se prueba en CI

Antes de abrir el PR (o en un borrador):

```bash
git push -u origin <rama>
gh workflow run ci.yml --ref <rama>
gh run list --workflow ci.yml --branch <rama> --limit 1
gh run watch <run-id>
gh run view <run-id> --log-failed
```

El lanzamiento manual corre **los mismos jobs** que un push (`app`, `db` y,
desde el PR B, `e2e`). Una migración, política o función está probada solo con
la salida del job `db` **de ese mismo commit**; el PR enlaza el run.

Para escribir un test pgTAP: un archivo por tema en `supabase/tests/`, la
identidad con `set local role authenticated;` y `set local "request.jwt.claims"
= '{"sub":"<uuid>","role":"authenticated"}';` (research R2; **nunca**
`request.jwt.claim.sub`). Míralo fallar: rompe la política a propósito en un
commit de prueba y comprueba que el job se pone rojo (TESTING §6, paso 5).

## 3. Usar la app en desarrollo: `juntia-dev`

`juntia-dev` (`itfrhnadovezpahikuol`) es un proyecto Free de la segunda
fundadora, **sin datos reales** y con claves propias (ADR-011 §9.5). Desde la
decisión 18 (6 de noviembre de 2026) es además el entorno desechable donde los
agentes iteran pgTAP, integración y E2E sin correo con `npm run db:dev:reset`,
`test:db:dev`, `test:integration:dev` y `e2e:dev`; preparación, guardia y
límites en `docs/TESTING.md` §2, «Iterar contra `juntia-dev`». Un
`db:dev:reset` borra los perfiles y movimientos de las cuentas usadas a mano. Está en **East US (North Virginia)**, no en la región
de producción (São Paulo): la región no se puede cambiar sin recrear el proyecto, y
los fundadores la aceptaron el 5 de noviembre de 2026 porque dev no guarda datos
reales y la región no cambia el comportamiento de las migraciones. Las latencias
medidas en dev no representan a producción.

### Variables de entorno (solo nombres; los valores, del panel del proyecto)

| Variable | Dónde | Nota |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` y Vercel | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local` y Vercel | Clave publicable (`sb_publishable_…`) |
| `SITE_URL` | `.env.local` y Vercel | Base de los enlaces de correo (`http://localhost:3400` en local; el puerto, en `docs/TESTING.md` §2) |
| `JUNTIA_INTERNAL_SURFACE` | Solo local o CI | De la 001 |

**Ninguna clave de servicio ni secreta** en `.env.local`, en Vercel ni en ninguna
ruta de la app (FR-011, FR-058). En Vercel, **Production** apunta al proyecto de
producción y **Preview** a `juntia-dev` (plan, punto para el revisor). `.env.local`
no se versiona.

### Aplicar migraciones a `juntia-dev` (CLI v2 fijada)

```bash
npx --yes supabase@2.121.0 login
npx --yes supabase@2.121.0 link --project-ref itfrhnadovezpahikuol
npx --yes supabase@2.121.0 projects list      # el proyecto enlazado lleva la marca ●
cat supabase/.temp/project-ref                 # debe decir itfrhnadovezpahikuol
npx --yes supabase@2.121.0 db push --linked --dry-run
npx --yes supabase@2.121.0 db push --linked
```

- **Comprobar el destino antes de aplicar**, siempre: si `project-ref` no es
  `itfrhnadovezpahikuol`, parar.
- **Ningún equipo se queda enlazado a producción** (ADR-011 §9.5). Las
  migraciones de producción se aplican después del merge, con el mismo
  procedimiento y el `project-ref` de producción, en una sola sesión que termina
  con `unlink` y, en el equipo de trabajo, con volver a enlazar `juntia-dev`. Las
  lanza un fundador, o el gestor (Claude Code) en el equipo de un fundador, con su
  sesión de la CLI y **su confirmación explícita antes de cada paso de escritura**
  (`link`, `db push`, etiqueta, `unlink`); dry-run, listados y consultas de
  lectura no la necesitan. Mientras el equipo está enlazado a producción, ningún
  otro agente trabaja en esa carpeta (ajuste del 5 de noviembre de 2026; antes,
  solo la segunda fundadora desde su equipo). **Después de cada `db push` a
  producción**, el gestor y un fundador comprueban que `pg_graphql` está quitado o desactivado y que
  «Exposed schemas» es solo `public`, y pegan la salida sin claves en la
  evidencia (FR-005 en producción). Producción no recibe datos reales hasta que
  esa comprobación pasa.
- **Recuperación si la sesión se corta.** Si algo falla o se interrumpe entre
  `link` a producción y `unlink` (un `db push` que falla, la terminal cerrada, el
  agente detenido), la carpeta puede seguir enlazada a producción. Por eso, **antes
  de cualquier trabajo con Supabase** en un equipo de trabajo, y después de
  cualquier error o interrupción, se lee `supabase/.temp/project-ref`:
  - si es `itfrhnadovezpahikuol`, se sigue;
  - si es `enwaxmwgldqohfawxhdm` o cualquier otro valor, **se para toda operación
    con `--linked`**, se avisa al fundador y, con su confirmación, se ejecuta
    `npx --yes supabase@2.121.0 unlink`, luego `link --project-ref
    itfrhnadovezpahikuol` y se vuelve a leer `project-ref` antes de continuar. Si
    la interrupción fue a mitad de un `db push` a producción, antes de desenlazar
    se lee `migration list --linked` y se registra en la evidencia qué quedó
    aplicado.

  La sesión de la CLI del fundador alcanza todos los proyectos de la
  organización, producción incluida; el enlace local solo elige el destino por
  defecto. Por eso la confirmación humana antes de cada escritura es la barrera
  principal, no el enlace.
- Nunca `--include-seed` en un `db push`: `supabase/seed.sql` es solo de pruebas.
  La única excepción es `npm run db:dev:reset`, que reinicia `juntia-dev` con
  esa semilla porque es desechable (decisión 18); producción no se siembra nunca.
- Con la CLI v3 la sintaxis es `--remote=<ref>` (ADR-011 §9.5); subir de major es
  un PR propio.

### Configuración de Auth en cada proyecto alojado (una vez, la dueña)

1. **Correo:** confirmación obligatoria. **Plantillas: no se tocan** (enmienda
   del 5 de noviembre de 2026, decisión de Alejandro, «Adaptar la app»). En el
   plan Free no se pueden editar sin SMTP propio («Set up custom SMTP to edit
   templates»), así que los proyectos alojados mandan la plantilla por defecto:
   `{{ .ConfirmationURL }}` pasa por `/auth/v1/verify` de Supabase y redirige a
   `/auth/confirm?next=signup|recovery&code=…` (PKCE), el destino que fija la app
   con `emailRedirectTo`/`redirectTo` (`SITE_URL` o el origen de la petición).
   Las plantillas de `supabase/templates/`
   (`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…`) solo
   aplican al Supabase local y al del runner. `/auth/confirm` acepta los dos
   caminos (`src/features/auth/confirm.ts`). **Limitación aceptada:** con la
   plantilla por defecto, el enlace se abre en el mismo navegador donde se hizo el
   registro o la recuperación; en otro navegador, el registro queda verificado y
   lleva a Entrar, y la recuperación pide un enlace nuevo. El SMTP propio sigue
   previsto antes de MVP-1 (decisión 16.10); desde el 17 de noviembre de 2026, al
   lanzamiento público (decisión 24.8).
2. **URL del sitio y de redirección:** producción → su dominio; `juntia-dev` →
   `http://localhost:3400` (3000 hasta el 7 de noviembre de 2026) y los previews de Vercel. Las Redirect URLs tienen que
   cubrir `<origen>/auth/confirm?next=…` (con `/**` basta).
3. **Hook Before User Created** → Postgres → `juntia_private.before_user_created_hook`.
4. **API › Exposed schemas:** solo `public`.
5. **Contraseña mínima: 8 caracteres** (Authentication › Providers › Email ›
   «Minimum password length»), igual que `[auth] minimum_password_length = 8` en
   `supabase/config.toml`. Requisito antes de probar el PR B en ese proyecto: Auth
   la aplica también a una llamada directa a la API, no solo la pantalla.
6. **Requisito del correo integrado, antes de probar el PR B** (research R5): los
   correos de los dos fundadores son miembros de la organización de Supabase, y
   **cada fundador recibe de verdad un correo de verificación** de ese proyecto;
   la evidencia del PR B lo registra (fecha y proyecto, sin el correo). Límite:
   **2 correos por hora en todo el proyecto**; cada registro, reenvío o
   recuperación manual cuenta.
7. **Lista permitida:** en el SQL Editor del proyecto,

   ```sql
   insert into juntia_data.signup_allowlist (email) values (lower('<correo>'));
   ```

   Una fila por fundador; quitar es `delete … where email = lower('<correo>')`.

## 4. Copia de seguridad y restauración (Q11; decisión 17)

**No se anota ningún dato real hasta que la primera copia y su restauración
tienen salida registrada** en la evidencia de la 002 (US-10.4, SC-010). **Y la
copia no se considera restaurable hasta que los dos caminos de 4.2 tienen salida
del job `db`** (research R6).

**Qué es una copia completa** (research R6): el **esquema por referencia** (las
migraciones de un commit concreto), los **datos** (`data.sql`) y un
**manifiesto** (modo, SHA y, en producción, la etiqueta; migraciones aplicadas;
recuentos y sumas de comprobación por tabla; `sha256` de `data.sql`). No se
vuelca el esquema con `pg_dump`.

**Dos modos, las mismas comprobaciones** (`scripts/backup-manifest.sh`, que crea
el PR A):

| Modo | Commit del esquema | Qué exige | Quién lo usa |
| --- | --- | --- | --- |
| `--mode ci --sha <sha>` | El **SHA exacto del commit que se verifica** (`$GITHUB_SHA`); no necesita etiqueta | Que las migraciones aplicadas a la base de origen sean exactamente las de ese SHA | El ensayo del job `db` (4.2): prueba el esquema del commit en revisión, no una etiqueta histórica |
| `--mode production --tag <db-prod-…>` | El commit de la **etiqueta de despliegue** | Que la etiqueta exista, y que las migraciones de producción sean exactamente las de ese commit | La copia real (4.1) y su restauración (4.3) |

En los dos modos, el manifiesto se genera y se verifica con el mismo código
(`--write` al copiar, `--verify` al restaurar): SHA, lista de migraciones,
recuentos, sumas de comprobación y `sha256`. Cualquier diferencia termina con
código distinto de 0.

**Fallar pronto, siempre.** Los procedimientos se ejecutan en **Git Bash** (también
en Windows) como scripts con `set -euo pipefail`: el primer comando que falla
detiene todo y su código de salida es el del script. No hay `|| break` ni
comprobaciones opcionales. El esquema de la etiqueta se toma con `git worktree
add` en una carpeta temporal, así que no se cambia la rama de trabajo y no hace
falta un `git checkout -` que pueda ocultar un fallo. Un `trap` de salida borra
los archivos descifrados y la carpeta temporal **y conserva el código de salida
original**.

### 4.0 Etiquetar el commit de producción (la dueña, al aplicar migraciones)

Cada vez que aplica migraciones a producción (§3), la dueña etiqueta el commit de
`main` que aplicó y la sube:

```bash
git tag -a db-prod-AAAA-MM-DD -m "Migraciones aplicadas a producción" <sha-de-main>
git push origin db-prod-AAAA-MM-DD
```

### 4.1 Copia (semanal, y antes del primer dato real) — modo producción

> **Desde el 15 de diciembre de 2026** el script real añade a lo que sigue: `--tag` opcional (por defecto, la última
> `db-prod-*`), `PG_BIN` y `BACKUP_ROLE` opcionales, `EXPECTED_PROJECT_REF` obligatoria, gpg sin caché del agente, el
> CR de `psql.exe` y un mensaje `COPIA FALLIDA: paso=…` en cada rechazo; además, ya no hace falta correrlo dentro del
> repositorio. La receta exacta para Windows está en **§4.4**. El
> bloque de abajo sigue siendo el diseño: las garantías no cambian.

`DB` es la cadena de conexión **directa** de producción del panel (Connect ›
Direct o Session pooler), con la contraseña de la base; se exporta en la sesión y
no se guarda en ningún archivo del repositorio. **Necesita una conexión de sesión:
directa o pooler en modo sesión; nunca pooler en modo transacción.** La sesión
exportadora mantiene abierta una transacción `repeatable read, read only` hasta
que terminen tanto `pg_dump --snapshot` como todas las consultas del manifiesto.
Estas importan esa misma instantánea con `SET TRANSACTION SNAPSHOT`, antes de
consultar migraciones, recuentos o hashes; una escritura o un inicio de sesión
concurrentes no alteran la vista de la copia. El cierre normal y el `trap` cierran
la sesión exportadora ([PostgreSQL 17: instantáneas sincronizadas](https://www.postgresql.org/docs/17/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION)). El script es
`scripts/backup.sh` (lo crea el PR A); esto es lo que hace:

```bash
#!/usr/bin/env bash
set -euo pipefail
: "${DB:?exporta DB con la cadena de conexión de producción}"
TAG=$(git describe --tags --match 'db-prod-*' --abbrev=0 origin/main)
# Nombre único con marca de tiempo al segundo; si aun así existe, el script falla (nunca sobrescribe).
NAME="juntia-$(date +%Y-%m-%dT%H%M%S)"
OUT_GPG="$PWD/$NAME.tar.gpg"; OUT_MAN="$PWD/$NAME.manifest.txt"
# Temporal en la misma carpeta de destino: el paso final es un enlace duro, atómico en el mismo sistema de archivos.
WORK=$(mktemp -d "$PWD/.juntia-backup.XXXXXX"); SRC="$WORK/src"; PUBLISHED=()
SNAPSHOT_PID= SNAPSHOT_INPUT= SNAPSHOT_OUTPUT=
cleanup() {
  rc=$?
  if [ -n "$SNAPSHOT_PID" ]; then
    if [ -n "$SNAPSHOT_INPUT" ]; then exec {SNAPSHOT_INPUT}>&- || true; fi
    if [ -n "$SNAPSHOT_OUTPUT" ]; then exec {SNAPSHOT_OUTPUT}<&- || true; fi
    wait "$SNAPSHOT_PID" || true
  fi
  if [ "$rc" -ne 0 ]; then rm -f "${PUBLISHED[@]}"; fi   # solo lo que este script publicó
  git worktree remove --force "$SRC" 2>/dev/null || true
  rm -rf "$WORK"                                          # data.sql en claro, tar, manifiesto y .gpg temporales
  exit "$rc"
}
trap cleanup EXIT
test ! -e "$OUT_GPG" && test ! -e "$OUT_MAN"
git worktree add --detach "$SRC" "$TAG"
coproc SNAPSHOT_EXPORTER { psql "$DB" -X -qAt -v ON_ERROR_STOP=1; }
SNAPSHOT_PID=$SNAPSHOT_EXPORTER_PID
exec {SNAPSHOT_INPUT}>&"${SNAPSHOT_EXPORTER[1]}"
exec {SNAPSHOT_OUTPUT}<&"${SNAPSHOT_EXPORTER[0]}"
original_input=${SNAPSHOT_EXPORTER[1]}; original_output=${SNAPSHOT_EXPORTER[0]}
exec {original_input}>&-; exec {original_output}<&-
printf 'begin isolation level repeatable read read only;\nselect pg_export_snapshot();\n' >&"$SNAPSHOT_INPUT"
IFS= read -r -t 30 SNAPSHOT <&"$SNAPSHOT_OUTPUT"
[[ $SNAPSHOT =~ ^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$ ]]
pg_dump "$DB" --snapshot="$SNAPSHOT" --data-only --column-inserts --on-conflict-do-nothing \
  -t 'juntia_data.*' -t auth.users -t auth.identities -f "$WORK/data.sql"
# Bloqueante: falla si la etiqueta no existe o si las migraciones de producción ≠ las de la etiqueta.
bash scripts/backup-manifest.sh --write --mode production --tag "$TAG" \
  --snapshot "$SNAPSHOT" --migrations "$SRC/supabase/migrations" --db "$DB" --data "$WORK/data.sql" > "$WORK/manifest.txt"
printf 'commit;\n\\q\n' >&"$SNAPSHOT_INPUT"
exec {SNAPSHOT_INPUT}>&-; exec {SNAPSHOT_OUTPUT}<&-
wait "$SNAPSHOT_PID"; SNAPSHOT_PID=
tar -cf "$WORK/juntia.tar" -C "$WORK" data.sql manifest.txt
gpg --symmetric --cipher-algo AES256 -o "$WORK/juntia.tar.gpg" "$WORK/juntia.tar"
# Comprobación real: descifrar en la carpeta temporal y comparar con el original. Pide la
# contraseña si el agente de gpg no la tiene en caché; no usa --batch para no fallar sin ella.
gpg -d -o "$WORK/check.tar" "$WORK/juntia.tar.gpg"
cmp -s "$WORK/juntia.tar" "$WORK/check.tar"            # con set -e, si difieren, no se publica nada
# Publicación: solo después de todas las comprobaciones. ln falla si el destino existe.
ln "$WORK/juntia.tar.gpg" "$OUT_GPG"; PUBLISHED+=("$OUT_GPG")
ln "$WORK/manifest.txt" "$OUT_MAN"; PUBLISHED+=("$OUT_MAN")
echo "COPIA LISTA: $NAME.tar.gpg (etiqueta $TAG)"
```

- `-t 'juntia_data.*'` y no `-n juntia_data`: con `-t` presente, `-n` se ignora
  (research R6). `--column-inserts`, para que una columna que falte en el destino
  falle en lugar de desplazar valores.
- **Lo que garantiza** (y nada más):
  - todo se escribe primero en una carpeta temporal `.juntia-backup.*` dentro de
    la carpeta de destino, que el `trap` borra siempre, con éxito o con fallo;
  - el `.gpg` y el manifiesto solo aparecen con su nombre final **después** de
    pasar todas las comprobaciones, cada uno con un enlace duro, que es atómico y
    falla si el nombre ya existe;
  - **nunca sobrescribe** una copia: el nombre lleva fecha y hora al segundo, y si
    aun así existe, el script falla antes de empezar;
  - si algo falla, el código de salida es distinto de 0, `COPIA LISTA` no
    aparece, no queda `data.sql` en claro, y si el fallo llega entre los dos
    enlaces, el `trap` borra el que este script ya había publicado.
  - **No** garantiza nada sobre copias anteriores ni sobre la carpeta donde el
    fundador las guarde después.
- El manifiesto no lleva datos personales y se pega en la evidencia.
- La frase de paso va en el gestor de contraseñas del fundador, nunca junto al
  archivo. El `.gpg` se guarda **fuera de Supabase y del repositorio**.

### 4.2 Ensayo de los dos caminos, en CI con datos de prueba — modo CI

`npm run db:restore-drill` corre en el job `db` de cada PR de código, con
`set -euo pipefail` y el mismo `trap`. Usa `--mode ci --sha "$GITHUB_SHA"`: el
esquema es **el del commit que se está verificando**. Siembra datos de prueba,
hace la copia como en 4.1 contra el Supabase del runner y la restaura **dos
veces, siempre desde una base vacía**:

- **Camino A · Supabase local:** `supabase db reset` con las migraciones de ese
  SHA y sin la semilla, y después `psql -v ON_ERROR_STOP=1 -1 -f data.sql`.
- **Camino B · PostgreSQL 17 normal** del runner (servidor de PGDG, sin
  Supabase): `createdb`, `plain-postgres-bootstrap.sql`, cada migración de ese
  SHA con `psql -v ON_ERROR_STOP=1 -1` (el bucle se corta con el código de la
  migración que falla), y `data.sql`. Antes, compara las columnas de
  `auth.users` y `auth.identities` del arranque con las del stack local y falla
  si difieren.

En los dos: `backup-manifest.sh --verify` es obligatorio y bloqueante; en el A,
además, un usuario restaurado entra.

**Controles negativos** (PR A, en el mismo job): el ensayo se repite con
fallos inyectados y **debe fallar** en cada uno, sin imprimir nunca el mensaje de
éxito:

1. una migración rota añadida en una copia temporal de `supabase/migrations/`;
2. un manifiesto con un recuento alterado;
3. un manifiesto con otro SHA;
4. un `data.sql` modificado (no coincide el `sha256`).
5. **una restauración que falla a mitad** (camino B con la migración rota): además de fallar, **no debe quedar ninguna base `juntia_restore*`** en el servidor del runner (`select count(*) from pg_database where datname like 'juntia_restore%'` = 0) y el log debe existir con su `exit=` distinto de 0;
6. **una copia que falla** (por ejemplo, el manifiesto rechaza otro SHA): **no debe quedar ningún archivo de salida** (`juntia-*.tar.gpg`, `juntia-*.manifest.txt`) ni carpeta `.juntia-backup.*`;
7. una copia con un nombre de destino que ya existe: falla y el archivo existente queda intacto (mismo `sha256`);
8. **un `dropdb` que falla** después de una restauración correcta (`DROPDB=false`): el script **debe salir con código distinto de 0**, el log debe contener `exit=1` y «DROP FALLÓ» con el nombre de la base, y **no** debe aparecer «RESTAURACIÓN LISTA»; después el job borra esa base y comprueba que no queda ninguna `juntia_restore*`;
9. **un descifrado de comprobación que no coincide** (se altera `juntia.tar.gpg` entre el cifrado y la comprobación): la copia falla y no publica nada.

El job comprueba el código de salida distinto de 0 de cada uno y que la salida no
contiene la marca de éxito; si un control negativo «pasa», el job falla. **Ningún
dato real pasa por CI.**

### 4.3 Restauración real, en el equipo de un fundador (camino B, modo producción)

Solo cuando el camino B tiene salida verde del job `db` del commit de la etiqueta
o posterior. En un PostgreSQL 17 instalado en el equipo (sin Docker), en una base
**vacía**. El script es `scripts/restore-plain.sh` (lo crea el PR A):

```bash
#!/usr/bin/env bash
set -euo pipefail
ARCHIVE=${1:?ruta del .tar.gpg}; PG=${PG:-postgresql://postgres@localhost}
STAMP=$(date +%Y%m%dT%H%M%S); DBNAME="juntia_restore_${STAMP}_$$"
LOG="$PWD/juntia-restore-$STAMP.log"                 # evidencia: recuentos y sumas, sin datos reales
WORK=$(mktemp -d); SRC="$WORK/src"; CREATED_DB=0; VERIFIED=0
cleanup() {
  rc=$?
  if [ "$CREATED_DB" -eq 1 ]; then
    # Borrar la base es parte del éxito: si falla, el script falla y dice qué limpiar a mano.
    if ${DROPDB:-dropdb} --force --maintenance-db="$PG/postgres" "$DBNAME"; then
      echo "base $DBNAME borrada" >> "$LOG"
    else
      echo "DROP FALLÓ: la base $DBNAME puede tener datos reales; bórrala a mano con dropdb --force $DBNAME" | tee -a "$LOG" >&2
      [ "$rc" -eq 0 ] && rc=1
    fi
  fi
  git worktree remove --force "$SRC" 2>/dev/null || true
  rm -rf "$WORK"                                        # tar y data.sql descifrados
  # El código final se registra cuando ya se sabe si la limpieza funcionó.
  echo "exit=$rc base=$DBNAME creada_por_este_script=$CREATED_DB" >> "$LOG"
  # Único marcador de éxito global: solo con el manifiesto verificado y la limpieza completa.
  if [ "$rc" -eq 0 ] && [ "$VERIFIED" -eq 1 ]; then echo "RESTAURACIÓN LISTA" | tee -a "$LOG"; fi
  exit "$rc"
}
trap cleanup EXIT
gpg -d -o "$WORK/juntia.tar" "$ARCHIVE"
tar -xf "$WORK/juntia.tar" -C "$WORK"
SHA=$(sed -n 's/^sha=//p' "$WORK/manifest.txt"); test -n "$SHA"
git worktree add --detach "$SRC" "$SHA"
# La base no debe existir: si existe, falla y no la toca (nunca borra una base que no creó).
test "$(psql "$PG/postgres" -X -A -t -c "select count(*) from pg_database where datname = '$DBNAME'")" = 0
createdb --maintenance-db="$PG/postgres" "$DBNAME"; CREATED_DB=1
psql "$PG/$DBNAME" -X -v ON_ERROR_STOP=1 -f "$SRC/supabase/restore/plain-postgres-bootstrap.sql"
for m in "$SRC"/supabase/migrations/*.sql; do
  psql "$PG/$DBNAME" -X -v ON_ERROR_STOP=1 -1 -f "$m"     # con set -e, la primera que falla detiene todo
done
psql "$PG/$DBNAME" -X -v ON_ERROR_STOP=1 -1 -f "$WORK/data.sql"
# Escribe en el log los recuentos y sumas de origen y de destino; falla si no coinciden.
bash scripts/backup-manifest.sh --verify --mode production --manifest "$WORK/manifest.txt" \
  --migrations "$SRC/supabase/migrations" --db "$PG/$DBNAME" --data "$WORK/data.sql" | tee -a "$LOG"
echo "manifiesto verificado (paso intermedio, no es el éxito final)" >> "$LOG"; VERIFIED=1
```

- **Base temporal propia:** el script crea `juntia_restore_<fecha-hora>_<pid>`,
  apunta que la creó él, y el `trap` la borra **tanto si termina bien como si
  falla**, después de escribir la evidencia en `juntia-restore-<fecha-hora>.log`.
  Si el nombre ya existe, falla sin tocarla: nunca borra una base que no creó.
- **El log** solo lleva recuentos, sumas de comprobación, el SHA, el código de
  salida y el nombre de la base; ningún dato real. Es lo que se pega en la
  evidencia, con `MANIFIESTO COINCIDE`. Si el log termina en `exit=` distinto
  de 0, la restauración **no** cuenta.
- Al terminar, el servicio de PostgreSQL se apaga o se desinstala (ADR-011 §9.6).
- **Sin escrituras concurrentes de la app** (precisión operativa, recomendación de GPT del 16 de diciembre de 2026, a raíz del
  #209). La carga de una restauración toma bloqueos de tabla, y una escritura simultánea fallaría con `40P01`. Las restauraciones de
  §4.3 y §4.4 cargan en una base vacía y desechable, a la que la app no apunta, así que ahí no hay escrituras de la app. **Si alguna vez
  se restaura en una base que la app usa** (por ejemplo, para recuperar producción), antes de cargar se impiden las escrituras de la app:
  nadie usa Juntia durante la restauración, y la app no vuelve a escribir hasta que la restauración y su verificación terminan. Ese camino no tiene
  hoy receta en este quickstart: antes de usarlo, se escribe y se revisa.

### 4.4 Copia y restauración en Windows (Git Bash)

Hasta el 14 de diciembre de 2026, `scripts/backup.sh` nunca había completado una copia de producción en Windows. Las causas
y los arreglos (PR #199, 15 de diciembre de 2026):

| Punto | Qué pasaba | Arreglo |
| --- | --- | --- |
| CR de `psql.exe` | `psql.exe` termina cada línea en CRLF. `read` de bash conserva el CR, así que el identificador de la instantánea no pasaba la validación: **exit 1 sin mensaje** | Se quita el CR del identificador. En Git Bash, `$(…)`, `sed`, `grep` y `awk` ya lo quitan, así que el manifiesto no se rompía ahí; aun así, toda lectura de `psql` pasa por `tr -d '\r'` (`backup-manifest.sh` y `restore-plain.sh`), por si otro bash no lo quita |
| Fallos callados | Cada comprobación salía con `exit 1` y sin texto. Los logs de `pg_dump` y `psql` se borraban con la carpeta temporal | `COPIA FALLIDA: paso=… exit=… línea=…` y, si la hay, la primera línea `ERROR`/`FATAL` del paso (sin `DETAIL`, `CONTEXT` ni filas). `backup-manifest.sh` dice qué rechaza con `MANIFIESTO RECHAZADO: …` |
| Binarios fuera del PATH | El instalador de EDB deja `psql` y `pg_dump` en `C:/Program Files/PostgreSQL/17/bin` | `PG_BIN` opcional, con barras de Windows o de Git Bash (`scripts/pg-tools.sh`). Si falta una herramienta, el mensaje lo dice antes de conectar |
| Carpeta de trabajo | `git describe` corría en la carpeta actual, así que había que correr el script dentro del repo y la copia quedaba en la raíz de un repositorio público, sin `.gitignore` | `git -C "$ROOT"`: se corre desde una carpeta fuera del repo. Además, `.gitignore` excluye `juntia-*.tar.gpg`, `juntia-*.manifest.txt`, `.juntia-backup.*/` y `juntia-restore-*.log` |
| Login temporal del CLI | Entra con su propio rol y solo lee las tablas como `postgres` | `BACKUP_ROLE=postgres`: `pg_dump --role` y `SET ROLE` en la sesión del manifiesto, antes del `BEGIN`. El manifiesto corre con `row_security = off`: si el rol no salta la RLS, falla en lugar de contar menos filas |
| El proyecto equivocado | Nada impedía copiar `juntia-dev` con la etiqueta de producción y darla por buena, porque sus migraciones pueden coincidir | En modo producción es obligatoria `EXPECTED_PROJECT_REF`, y la conexión solo se acepta de una forma: `DB=postgres` exacto y las variables `PG*` del login temporal. `PGUSER` tiene que ser exactamente `<usuario>.<ref>`, `PGPORT` 5432 y `PGHOST` un pooler `aws-N-<región>.pooler.supabase.com` o exactamente `db.<ref>.supabase.co`, con el ref esperado. Se rechazan una URL o un `key=value` en `DB`, `PGSERVICE`, `PGSERVICEFILE` y `PGHOSTADDR`. Los mensajes no imprimen la contraseña ni la conexión. El modo `ci` no cambia |
| El destino de la restauración | `restore-plain.sh` en modo producción iba a `postgresql://postgres@localhost` por omisión, sin comprobar a qué servidor llegaba | En modo producción, `PG` tiene que ser explícito, en `localhost` o `127.0.0.1` y con puerto, sin contraseña. Se rechazan `PGSERVICE`, `PGSERVICEFILE` y `PGHOSTADDR`, y, antes de descifrar, `show data_directory` del servidor tiene que ser la carpeta de `RESTORE_DATA_DIR`. Si no, `DESTINO RECHAZADO: …; no se importó nada`. El modo `ci` y el ensayo no cambian |
| Restos en `%TEMP%` | Las carpetas temporales eran `tmp.*`, indistinguibles de las de otros programas, y el runbook mandaba borrar `/tmp/tmp.*` | Una carpeta identificable por ejecución (`.juntia-backup.*` en la copia, `juntia-restore-work.*` en la restauración), cuya ruta el script imprime al empezar. Si el proceso muere, se borra esa y solo esa |
| Etiqueta fija | El script solo admitía la última `db-prod-*` | `--tag db-prod-…` opcional, que tiene que estar en la historia de `origin/main`. El manifiesto sigue rechazando la copia si las migraciones aplicadas no son exactamente las de esa etiqueta |
| La caché del agente de gpg | El descifrado de comprobación usaba la frase recién escrita, en caché, y no probaba la frase guardada | `--no-symkey-cache` en los dos `gpg` del modo producción de `backup.sh` y en el descifrado de producción de `restore-plain.sh`: cada uno pide la frase otra vez, y se pega desde el gestor de contraseñas |
| `core.autocrlf` | Con `core.autocrlf=true`, el worktree de las migraciones salía con CRLF y los cuerpos de las funciones restauradas habrían llevado CR | `backup.sh` y `restore-plain.sh` crean el worktree con `-c core.autocrlf=false -c core.eol=lf` |
| Probado sin cambios | `coproc` y `read -t` con un `.exe` nativo, `ln` (enlace duro en NTFS; rechaza un destino que ya existe), `tar` con rutas `/c/…`, rutas con espacios y `git hash-object` con `core.autocrlf=true` funcionan en Git Bash | — |
| gpg | Sin `--batch`, gpg de Git para Windows abre la ventana de `pinentry-w32` (comprobado el 14 de diciembre de 2026) | Sin cambio: la frase la escribe o la pega el fundador en esa ventana |

Lo prueban `tests/backup-portability.test.ts` (con un `psql` falso que devuelve CRLF, en `verify` y en el job `app`) y,
contra PostgreSQL de verdad, el job `restore-drill` (§4.2), cuya copia buena y cuya verificación del camino A corren con
`BACKUP_ROLE=postgres`.

**Corrida de prueba contra `juntia-dev` (15 de diciembre de 2026, en Windows, sobre `6b49e90`):** con `--tag
db-prod-2026-12-13-flujo`, porque `juntia-dev` iba dos migraciones detrás de la última etiqueta. La estimación previa fue de
448 kB de heap y unas 214 filas; la descarga, de menos de 2 MB. El resultado fue `COPIA LISTA`: un `.tar.gpg` de 44 kB y un
manifiesto con 30 migraciones iguales a las de la etiqueta, 43 tablas y sin CR. El archivo se descifró, traía exactamente
`data.sql` y `manifest.txt`, y `data_sha256` coincidió. El primer intento falló en la conexión, sin descargar nada, porque el
login temporal había caducado unos 15 minutos después de pedirlo: el mensaje nuevo lo mostró (`EAUTHQUERY`). La frase de esa
prueba fue sintética y de un solo uso; ni el llavero ni la frase de los fundadores intervinieron. **No se restauró.** Las
comprobaciones de proyecto, de autocrlf y de caché de gpg llegaron después de esa corrida y no se repitió (decisión 45).

#### Requisitos, una vez por equipo

- **Git para Windows** (Git Bash): trae `gpg`, `tar` y `sha256sum`.
- **PostgreSQL 17** (instalador de EDB o de PGDG): el cliente para la copia, y `initdb` y `pg_ctl` para la restauración
  (destino A). No hace falta añadirlo al PATH: basta `PG_BIN`.
- **Node** (para `npx`) y la sesión del CLI de Supabase iniciada (`npx -y supabase@2.119.0 login`) con la cuenta que tiene
  acceso al proyecto de producción.
- Un clon de `flashwp3-ctrl/juntia` y una **carpeta de copias fuera del repositorio**, en un disco NTFS local y fuera de
  carpetas sincronizadas: el paso final es un enlace duro.
- **`[V]` Volumen cifrado:** la carpeta de copias (donde la copia crea su `.juntia-backup.*`), la carpeta temporal
  (`%TEMP%`, donde la restauración crea `juntia-restore.*` y `juntia-restore-work.*`) y la carpeta del clúster desechable
  (`juntia-restore.*/pg`, que guarda los datos restaurados) deberían estar en un volumen con BitLocker o con el cifrado de
  dispositivo de Windows activo. `data.sql` existe en claro mientras dura la copia y la restauración, el clúster guarda los
  datos en claro hasta que se borra, y `rm -rf` no es un borrado seguro. Se comprueba en Configuración › Privacidad y seguridad › Cifrado del dispositivo, o con
  `manage-bde -status` en una terminal de administrador.

#### Copia de producción (con el «sí» del fundador)

1. **Un worktree propio, enlazado a producción.** Así el checkout de trabajo sigue enlazado a `juntia-dev` y los scripts
   son los de `main`:

   ```bash
   cd <clon-de-juntia>
   git fetch origin --tags
   git worktree add <carpeta-worktree-copias> origin/main
   cd <carpeta-worktree-copias>
   npx -y supabase@2.119.0 link --project-ref enwaxmwgldqohfawxhdm   # la contraseña de la base se deja en blanco
   ```

2. **La estimación de bytes** (decisión 45), en una ventana nueva de Git Bash. Primero se comprueba que las variables son de
   producción: el usuario tiene que terminar en `.enwaxmwgldqohfawxhdm`. Si `eval` no imprime nada o el usuario no termina
   así, se para: sin las variables, `psql` iría a `localhost:5432`.

   ```bash
   umask 077
   eval "$(npx -y supabase@2.119.0 db dump --linked --dry-run | grep '^export PG')"
   printf '%s %s\n' "$PGHOST" "$PGUSER"
   "C:/Program Files/PostgreSQL/17/bin/psql.exe" postgres -X -qAt -c "set role postgres" -c "select pg_size_pretty(sum(pg_table_size(c.oid))), sum(greatest(c.reltuples,0))::bigint from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and (n.nspname='juntia_data' or (n.nspname='auth' and c.relname in ('users','identities')))"
   "C:/Program Files/PostgreSQL/17/bin/psql.exe" postgres -X -qAt -c "select datcollate, datctype, datlocprovider, datlocale from pg_database where datname='postgres'"
   ```

   La descarga es del orden de la primera suma (`pg_table_size`, con TOAST), más el texto de los `INSERT`. Por encima de
   100 MB necesita el «sí» de un fundador. La segunda consulta es para la intercalación (abajo); su resultado se
   anota en la evidencia.

3. **La copia, enseguida.** El login temporal caduca en minutos: si pasó más de ~5 minutos desde el paso 2, se vuelve a
   pedir. Todo va en la misma ventana:

   ```bash
   umask 077
   eval "$(npx -y supabase@2.119.0 db dump --linked --dry-run | grep '^export PG')"
   printf '%s %s\n' "$PGHOST" "$PGUSER"            # el usuario termina en .enwaxmwgldqohfawxhdm
   cd <carpeta-de-copias>
   EXPECTED_PROJECT_REF=enwaxmwgldqohfawxhdm PG_BIN="C:/Program Files/PostgreSQL/17/bin" DB=postgres BACKUP_ROLE=postgres \
     bash <carpeta-worktree-copias>/scripts/backup.sh
   ```

   - `DB=postgres` es el nombre de la base. El servidor, el puerto, el usuario y la contraseña temporal salen de las
     variables `PG*`, que solo viven en esa ventana. El pooler de esas variables es el de **sesión** (puerto 5432), el que
     exige la instantánea compartida. Si la conexión no es de `EXPECTED_PROJECT_REF`, el script para antes de conectar.
   - Solo se acepta esa forma: `DB=postgres` y las variables `PG*` del `eval`, con `PGUSER` `cli_login_postgres.<ref>`, un
     host del pooler de Supabase y el puerto 5432. Si la ventana trae `PGHOSTADDR`, `PGSERVICE` o `PGSERVICEFILE` de otra
     cosa, el script para y pide el `unset`. Ningún mensaje imprime la contraseña ni la conexión.
   - Al empezar, el script imprime la ruta de su carpeta temporal (`Carpeta temporal de esta copia …`): es la del paso 5.
   - gpg abre la ventana de `pinentry-w32` tres veces: la frase, su repetición y, para el descifrado de comprobación, la
     frase otra vez. **Esta tercera vez se pega desde el gestor de contraseñas**, sin reescribirla: así la comprobación
     prueba la frase guardada. Nadie más la ve.
   - El éxito es una sola línea: `COPIA LISTA: juntia-AAAA-MM-DDTHHMMSS.tar.gpg (modo production, referencia db-prod-…)`.
     Cualquier otra salida es `COPIA FALLIDA: paso=…`, y entonces no se publica nada. Un `MANIFIESTO RECHAZADO:
     migraciones aplicadas no coinciden` quiere decir que la última migración aplicada a producción no tiene su etiqueta
     (§4.0). **Antes de pegar un `COPIA FALLIDA`** en la evidencia, en un PR o en un chat, se tachan el host y el usuario
     que trae la causa.

4. **Al terminar:**

   ```bash
   unset PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE
   gpgconf --kill gpg-agent
   ```

   Se cierra la ventana, y el `.tar.gpg` se guarda fuera de Supabase y del repositorio. El manifiesto (sin datos personales)
   se pega en la evidencia. El worktree se conserva para la copia semanal o se borra con `git worktree remove`.

5. **Tras un `COPIA FALLIDA`, una interrupción (Ctrl+C) o un cierre de la ventana:** el `trap` borra los temporales cuando
   el script termina por sí mismo, pero no si se mata el proceso. Entonces se borra a mano **solo la carpeta que esa
   ejecución imprimió al empezar** (`Carpeta temporal de esta copia …: <ruta>/.juntia-backup.XXXXXX`), que puede tener
   `data.sql` en claro: `rm -rf -- '<esa ruta>'`. Nunca un comodín como `.juntia-backup.*` o `/tmp/tmp.*`, que puede
   alcanzar la carpeta de otra ejecución o de otro programa. La restauración se limpia como dice su receta. `rm -rf` no es
   un borrado seguro: por eso la `[V]` del volumen cifrado.

#### Comprobar la copia sin base de datos

Sin dejar el contenido en claro en el disco. La frase se pega desde el gestor de contraseñas:

```bash
gpg --no-symkey-cache -d <copia>.tar.gpg | tar -tf -                       # exactamente data.sql y manifest.txt
gpg --no-symkey-cache -d <copia>.tar.gpg | tar -xOf - data.sql | sha256sum # igual a data_sha256=
grep '^data_sha256=' <copia>.manifest.txt
grep -c '^migration=' <copia>.manifest.txt; grep -c '^table=' <copia>.manifest.txt
gpgconf --kill gpg-agent
```

Esto prueba que la copia se descifra con la frase guardada y que está entera. **No prueba que se pueda restaurar**: eso solo
lo prueba `restore-plain.sh` hasta `RESTAURACIÓN LISTA` (§4.3), que verifica el manifiesto contra la base restaurada.

#### Restauración real: destino A (decisión 47)

**Decidido por los fundadores el 15 de diciembre de 2026, literal: «A: PostgreSQL local»** (maestro, decisión 47; es la
restauración real de V14, 005-T097). Se restaura en un clúster PostgreSQL 17 **desechable** en el equipo de un fundador,
creado para la prueba, que solo escucha en `localhost` y se borra al terminar. Los datos no salen del equipo, no se consume
egress y no se toca el servicio de PostgreSQL que ya está instalado.

Alternativas consideradas y descartadas:

| Destino | Por qué no |
| --- | --- |
| B · WSL con Ubuntu y PostgreSQL 17 de PGDG | Habría que instalar una distribución de WSL (el equipo solo tiene la de Docker Desktop) y copiar el `.tar.gpg` dentro |
| C · Un proyecto Supabase temporal | Los datos reales pasarían a otro proyecto en la nube. El plan Free admite dos proyectos activos, y ya están producción y `juntia-dev`. `restore-plain.sh` está hecho para un PostgreSQL plano |
| D · El job `restore-drill` alimentado con la copia | El repositorio es público, y los logs y los artefactos de CI también. Ningún dato real pasa por CI (§4.2) |

**Receta**, en una **ventana nueva** de Git Bash, sin las variables `PG*` de producción (se comprueba con `env | grep '^PG'`,
que no debe imprimir nada):

```bash
umask 077
export PG_BIN="C:/Program Files/PostgreSQL/17/bin"
RESTORE_TMP=$(mktemp -d "${TMPDIR:-/tmp}/juntia-restore.XXXXXX") && echo "Carpeta de esta restauración: $RESTORE_TMP"
export RESTORE_DATA_DIR="$RESTORE_TMP/pg"
"$PG_BIN/initdb.exe" -D "$RESTORE_DATA_DIR" -U postgres -A trust -E UTF8 \
    --locale-provider=icu --icu-locale=en-US --locale=C \
  && "$PG_BIN/pg_ctl.exe" -D "$RESTORE_DATA_DIR" -l "$RESTORE_TMP/pg.log" -w \
    -o "-p 15432 -c listen_addresses=localhost -c log_min_error_statement=panic -c log_error_verbosity=terse" start \
  && (cd <carpeta-de-copias> && TMPDIR="$RESTORE_TMP" PG=postgresql://postgres@localhost:15432 \
    bash <clon-de-juntia>/scripts/restore-plain.sh <copia>.tar.gpg)
"$PG_BIN/pg_ctl.exe" -D "$RESTORE_DATA_DIR" -m fast stop
"$PG_BIN/pg_ctl.exe" -D "$RESTORE_DATA_DIR" status > /dev/null
case $? in
  3|4) rm -rf -- "$RESTORE_TMP" && echo "borrada $RESTORE_TMP" ;;   # 3: detenido; 4: initdb no llegó a crear el clúster
  *) echo "EL SERVIDOR SIGUE EN MARCHA: no se borró $RESTORE_TMP; detenlo con pg_ctl stop y repite estas dos líneas" ;;
esac
gpgconf --kill gpg-agent
```

- **El éxito** es `MANIFIESTO COINCIDE` y después `RESTAURACIÓN LISTA` en `juntia-restore-*.log`; sin las dos, no cuenta. El
  clon tiene que contener la etiqueta de la copia (`git fetch origin --tags`).
- **`-A trust` se acepta a propósito** y solo para esta prueba. El clúster solo escucha en `localhost` y vive lo que dura la
  restauración. Además, el equipo es de un solo usuario, y cualquier proceso de ese usuario podría leer igualmente los
  archivos del clúster. Con `scram-sha-256` habría que crear y guardar otra contraseña sin ganar protección real frente a
  ese mismo usuario.
- **`pg.log` nunca se pega** en la evidencia, en un PR ni en un chat. Los dos `-c` de arranque evitan que el servidor
  escriba las sentencias que fallan, pero un error puede seguir citando valores. Se borra con la carpeta temporal.
- `--locale-provider=icu --icu-locale=en-US` es la intercalación de producción (ICU `en-US`; la consulta del 15 de
  diciembre de 2026, abajo), igual en Windows y en Linux. `--locale=C` es solo para la parte de libc, porque Windows no
  tiene `C.UTF-8` (comprobado: `initdb --locale=C.UTF-8` falla en Windows). Si un día producción cambia de intercalación,
  la segunda consulta del paso 2 lo dice, y el `initdb` se ajusta antes de restaurar.
  - *Constancia:* hasta el 15 de diciembre de 2026, la receta usaba `--locale-provider=builtin --builtin-locale=C.UTF-8`,
    el orden por punto de código, porque suponía que producción ordenaba así.
- **Una carpeta por restauración:** `mktemp -d` crea `juntia-restore.XXXXXX`, que guarda el clúster (`pg`), `pg.log` y,
  con `TMPDIR` apuntando a ella, la carpeta de trabajo del script (`juntia-restore-work.*`). Se anota la ruta que imprime
  el `echo`.
- **Si `initdb` o `pg_ctl start` fallan**, los `&&` paran la cadena y `restore-plain.sh` no corre. Si el destino no es ese
  clúster (otro puerto, otro servidor en `localhost:15432`, `RESTORE_DATA_DIR` equivocada), el script para con `DESTINO
  RECHAZADO` antes de descifrar.
- **La limpieza solo borra esa carpeta**, y solo si `pg_ctl status` confirma que el servidor está detenido (código 3) o
  que el clúster no llegó a existir (4). Si la ventana se cerró a medias, se abre otra, se exportan `PG_BIN` y
  `RESTORE_TMP` con la ruta anotada, y se repiten las líneas desde `export RESTORE_DATA_DIR` sin la cadena de `initdb`: el
  `stop`, el `status` y el `case`.

**La intercalación (era una `[V]`; resuelta el 15 de diciembre de 2026).** El manifiesto ordena cada tabla por su clave
primaria, y hay claves de texto (`email`, `id text`, `idempotency_key`): la huella solo coincide si la base restaurada ordena
el texto igual que producción. La segunda consulta del paso 2 lo dice, y el 15 de diciembre de 2026 dio ICU `en-US`
(`datlocprovider` = `i`, `datlocale` = `en-US`), no el orden por punto de código que suponía la receta. Por eso el `initdb`
del destino A usa `--locale-provider=icu --icu-locale=en-US`. La consulta se repite antes de cada restauración real: si da
otra cosa, se elige en `initdb` un proveedor y una intercalación equivalentes antes de restaurar.

**Primera corrida real (15 de diciembre de 2026; 005-T079 y T097).** Con el GO de GPT sobre el #199 y el «sí» de los
fundadores, sobre producción con solo datos de prueba. El fundador confirmó el cifrado del disco y escribió la frase en
`pinentry`; la estimación fue de 392 kB. Salieron `COPIA LISTA` (referencia `db-prod-2026-12-14-proyecciones`),
`MANIFIESTO COINCIDE` y `RESTAURACIÓN LISTA`, con 32 migraciones y 47 tablas, en un clúster desechable creado con la
intercalación de producción; después se detuvo y se borró su carpeta. La salida está en `specs/005-gate-mvp-1/evidence.md`,
«Antes del uso con datos reales».

## 5. Revisión de un PR de implementación

- Salida de `verify` y enlace al run de CI del último commit, con `app`, `db` y
  `e2e` en verde.
- Capturas a 390 y 1440 px en los dos temas de cada ruta nueva, y la pasada de
  Impeccable (plan, «PR de implementación»).
- La salida de cada `[V]` que comprueba lo construido del PR, o «pendiente:
  motivo». Ninguno se marca resuelto sin salida.
- Specs E2E añadidas por el PR y total acumulado (máximo 2 en la 002).
