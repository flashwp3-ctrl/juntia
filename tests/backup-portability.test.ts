// @vitest-environment node
// Copia en Windows (quickstart de la 002 §4.4): backup.sh y backup-manifest.sh con un psql que termina cada línea en CRLF,
// como psql.exe, y las herramientas fuera de PATH (PG_BIN). Sin base de datos: psql y pg_dump son falsos; git, tar y gpg,
// reales, con una frase sintética y un GNUPGHOME temporal. Lo de verdad contra PostgreSQL sigue en el job restore-drill.
import {afterAll,beforeAll,expect,it} from "vitest";
import {spawnSync} from "node:child_process";
import {chmodSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";

const bash=process.platform==="win32"?"C:/Program Files/Git/bin/bash.exe":"bash";
const slash=(p:string)=>p.replaceAll("\\","/");
const ROOT=slash(resolve("."));
const PASSPHRASE="frase-sintetica-de-la-prueba";
// gpg de Git Bash no arranca su agente con un GNUPGHOME de barras de Windows («C:/…»): se pasa a /c/….
const GNUPG_POSIX='if command -v cygpath > /dev/null 2>&1; then GNUPGHOME=$(cygpath -u "$GNUPGHOME"); export GNUPGHOME; fi; ';
let dir="",bin="",logs="",gnupg="",migrations="",versions="",sha="";

const FAKE_PSQL=String.raw`#!/usr/bin/env bash
# Simula psql.exe: cada línea de salida termina en CRLF.
set -euo pipefail
printf '%s\n' "$*" >> "$FAKE_LOG/psql-args"
if [[ "$*" == *"show data_directory"* ]]; then printf '%s\r\n' "$FAKE_DATA_DIRECTORY"; exit 0; fi
if [[ ${"${PGAPPNAME:-}"} == juntia_backup_snapshot_* ]]; then
  while IFS= read -r line; do
    case $line in
      *pg_export_snapshot*) printf '%s\r\n' "${"${FAKE_SNAPSHOT:-00000003-0000001B-1}"}" ;;
      '\q') exit 0 ;;
    esac
  done
  exit 0
fi
cat > "$FAKE_LOG/psql-stdin"
while IFS= read -r v; do printf 'migration=%s\r\n' "$v"; done < "$FAKE_VERSIONS"
printf 'table=juntia_data.expenses|%s|0123456789abcdef0123456789abcdef\r\n' "${"${FAKE_COUNT:-2}"}"
`;
// createdb y dropdb falsos: restore-plain.sh los exige; que createdb no se llame prueba que no se importó nada.
const FAKE_CREATEDB=String.raw`#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_LOG/createdb-args"
`;
const FAKE_PG_DUMP=String.raw`#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$@" > "$FAKE_LOG/pg_dump-args"
out=
while (($#)); do if [[ $1 = -f ]]; then out=$2; shift 2; else shift; fi; done
if [[ ${"${FAKE_DATA_CR:-0}"} = 1 ]]; then
  # Un texto de varias líneas escrito en Windows: el CR es dato y la huella es la de los bytes.
  printf "INSERT INTO juntia_data.expenses VALUES (1, 'nota\r\nsegunda línea');\n" > "$out"
else
  printf 'INSERT INTO juntia_data.expenses VALUES (1);\n' > "$out"
fi
`;

function run(script:string,args:string[],env:Record<string,string>,cwd=dir){
 return spawnSync(bash,["-c",GNUPG_POSIX+script,"prueba",...args],{cwd,encoding:"utf8",timeout:200_000,
  env:{...process.env,GITHUB_ACTIONS:"true",JUNTIA_BACKUP_PASSPHRASE:PASSPHRASE,GNUPGHOME:gnupg,FAKE_LOG:logs,FAKE_VERSIONS:versions,
   // Con barras de Windows en Windows: pg-tools.sh lo pasa por cygpath.
   PG_BIN:process.platform==="win32"?bin:slash(bin),DB:"postgresql://falso@127.0.0.1:1/postgres",...env}});
}
// Cada corrida empieza sin los registros de la anterior.
const resetLogs=()=>{for(const f of ["psql-args","psql-stdin","pg_dump-args"])rmSync(join(logs,f),{force:true});};
const manifestArgs=()=>readFileSync(join(logs,"psql-args"),"utf8").split("\n").find(l=>l.includes("import_snapshot="))??"";
const decrypt=(archive:string,into:string)=>run('printf "%s" "$JUNTIA_BACKUP_PASSPHRASE" | gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 0 -d "$1" | tar -xf - -C "$2"',[archive,into],{});
const backup=(env:Record<string,string>={},cwd=dir)=>(resetLogs(),run('bash "$1" --mode ci --sha "$2"',[`${ROOT}/scripts/backup.sh`,sha],env,cwd));
const outputs=(folder:string)=>readdirSync(folder).filter(n=>n.startsWith("juntia-")||n.startsWith(".juntia-backup."));

beforeAll(()=>{
 dir=mkdtempSync(join(tmpdir(),"backup-portability-"));
 bin=join(dir,"pg bin");logs=slash(join(dir,"logs"));gnupg=slash(join(dir,"gnupg"));migrations=slash(join(dir,"migrations"));versions=slash(join(dir,"versions.txt"));
 for(const d of [bin,logs,migrations])mkdirSync(d,{recursive:true});
 mkdirSync(gnupg,{recursive:true,mode:0o700});
 writeFileSync(join(bin,"psql"),FAKE_PSQL);writeFileSync(join(bin,"pg_dump"),FAKE_PG_DUMP);
 writeFileSync(join(bin,"createdb"),FAKE_CREATEDB);writeFileSync(join(bin,"dropdb"),FAKE_CREATEDB);
 chmodSync(join(bin,"createdb"),0o755);chmodSync(join(bin,"dropdb"),0o755);
 chmodSync(join(bin,"psql"),0o755);chmodSync(join(bin,"pg_dump"),0o755);
 sha=spawnSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).stdout.trim();
 const names=spawnSync("git",["ls-tree","--name-only",`${sha}:supabase/migrations`],{encoding:"utf8"}).stdout.trim().split("\n").filter(n=>n.endsWith(".sql"));
 writeFileSync(versions,names.map(n=>n.split("_")[0]).sort().join("\n")+"\n");
 // Las migraciones exactas del commit, para --verify, sin depender de cambios locales sin commit.
 const archived=spawnSync(bash,["-c",'git -C "$1" archive "$2" supabase/migrations | tar -xf - -C "$3" --strip-components=2',"prueba",ROOT,sha,migrations],{encoding:"utf8"});
 expect(archived.status,archived.stderr).toBe(0);
},300_000);
afterAll(()=>{
 spawnSync(bash,["-c",GNUPG_POSIX+"gpgconf --kill gpg-agent","prueba"],{env:{...process.env,GNUPGHOME:gnupg}});
 spawnSync("git",["worktree","prune"]);
 rmSync(dir,{recursive:true,force:true});
});

it("backup.sh publica la copia con un psql que devuelve CRLF, y el manifiesto queda sin CR",()=>{
 const out=join(dir,"copia sin repo");mkdirSync(out);
 const r=backup({BACKUP_ROLE:"postgres"},out);
 expect(r.status,r.stdout+r.stderr).toBe(0);
 expect(r.stdout).toContain("COPIA LISTA: juntia-");
 const files=outputs(out).sort();
 expect(files).toHaveLength(2);
 const manifest=readFileSync(join(out,files.find(n=>n.endsWith(".manifest.txt"))!),"utf8");
 expect(manifest).not.toContain("\r");
 expect(manifest).toMatch(new RegExp(`^mode=ci\nsha=${sha}\n`));
 expect(manifest.match(/^migration=\d{14}$/gm)?.length).toBe(readFileSync(versions,"utf8").trim().split("\n").length);
 expect(manifest).toMatch(/^data_sha256=[0-9a-f]{64}$/m);
 expect(manifest).toMatch(/^table=juntia_data\.expenses\|2\|[0-9a-f]{32}$/m);
 // BACKUP_ROLE llega a pg_dump y, como variables de psql, a la sesión del manifiesto; la instantánea, sin el CR.
 const dumpArgs=readFileSync(join(logs,"pg_dump-args"),"utf8");
 expect(dumpArgs).toContain("--role=postgres\n");expect(dumpArgs).toContain("--snapshot=00000003-0000001B-1\n");
 expect(manifestArgs()).toMatch(/ -v use_role=true -v role=postgres$/);
 // El .tar.gpg se descifra y trae exactamente data.sql y manifest.txt.
 const archive=slash(join(out,files.find(n=>n.endsWith(".tar.gpg"))!));
 const d=run('printf "%s" "$JUNTIA_BACKUP_PASSPHRASE" | gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 0 -d "$1" | tar -tf -',[archive],{});
 expect(d.status,d.stderr).toBe(0);
 expect(d.stdout.trim().split("\n").sort()).toEqual(["data.sql","manifest.txt"]);
 // backup-manifest.sh --verify, también con CRLF: coincide, y un recuento distinto se rechaza con mensaje.
 const extract=slash(join(dir,"extraida"));mkdirSync(extract);
 expect(decrypt(archive,extract).status).toBe(0);
 const verify=(env:Record<string,string>)=>run('bash "$1" --verify --mode ci --sha "$2" --manifest "$3/manifest.txt" --migrations "$4" --db "$DB" --data "$3/data.sql"',[`${ROOT}/scripts/backup-manifest.sh`,sha,extract,migrations],env);
 const ok=verify({});
 expect(ok.status,ok.stdout+ok.stderr).toBe(0);expect(ok.stdout).toContain("MANIFIESTO COINCIDE");
 const bad=verify({FAKE_COUNT:"3"});
 expect(bad.status).not.toBe(0);expect(bad.stderr).toContain("MANIFIESTO RECHAZADO");expect(bad.stdout).not.toContain("MANIFIESTO COINCIDE");
},300_000);

it("sin BACKUP_ROLE no hay rol; un CR dentro de un literal se conserva y data_sha256 es el de los bytes",()=>{
 const out=join(dir,"sin rol");mkdirSync(out);
 const r=backup({FAKE_DATA_CR:"1"},out);
 expect(r.status,r.stdout+r.stderr).toBe(0);
 expect(readFileSync(join(logs,"pg_dump-args"),"utf8")).not.toContain("--role=");
 expect(manifestArgs()).toMatch(/ -v use_role=false -v role=$/);
 const files=outputs(out);
 const manifest=readFileSync(join(out,files.find(n=>n.endsWith(".manifest.txt"))!),"utf8");
 const extract=slash(join(dir,"extraida sin rol"));mkdirSync(extract);
 expect(decrypt(slash(join(out,files.find(n=>n.endsWith(".tar.gpg"))!)),extract).status).toBe(0);
 const data=readFileSync(join(extract,"data.sql"));
 expect(data.includes(Buffer.from("nota\r\nsegunda"))).toBe(true);
 expect(manifest).toContain(`data_sha256=${createHash("sha256").update(data).digest("hex")}\n`);
},300_000);

it("F199-01 · en producción solo admite DB=postgres con las PG* del login temporal, del proyecto exacto",()=>{
 const REF="abcdefghijklmnopqrst",OTHER="tsrqponmlkjihgfedcba",POOLER="aws-0-sa-east-1.pooler.supabase.com";
 // La forma buena; cada caso cambia una sola cosa. Se detiene en la etiqueta inexistente, sin conectar ni publicar.
 const good={GITHUB_ACTIONS:"",DB:"postgres",EXPECTED_PROJECT_REF:REF,PGHOST:POOLER,PGPORT:"5432",PGUSER:`cli_login_postgres.${REF}`,PGPASSWORD:"secreto-de-prueba",PGHOSTADDR:"",PGSERVICE:"",PGSERVICEFILE:""};
 const prod=(env:Record<string,string>)=>run('bash "$1" --tag db-prod-no-existe',[`${ROOT}/scripts/backup.sh`],{...good,...env});
 const ok=prod({});
 expect(ok.status).not.toBe(0);expect(ok.stderr).toContain("db-prod-no-existe");expect(ok.stderr).not.toMatch(/PGUSER|PGHOST|DB debe/);
 expect(prod({PGHOST:`db.${REF}.supabase.co`}).stderr).toContain("db-prod-no-existe");
 const refused:[string,Record<string,string>,string][]=[
  ["sin EXPECTED_PROJECT_REF",{EXPECTED_PROJECT_REF:""},"EXPECTED_PROJECT_REF"],
  ["usuario de otro proyecto",{PGUSER:`cli_login_postgres.${OTHER}`},"PGUSER no es exactamente"],
  ["ref en el host pero no en el usuario",{PGHOST:`db.${REF}.supabase.co`,PGUSER:"cli_login_postgres"},"PGUSER no es exactamente"],
  ["ref como subcadena del usuario",{PGUSER:`cli_login_postgres.x${REF}`},"PGUSER no es exactamente"],
  ["ref como subcadena del host",{PGHOST:`db.x${REF}.supabase.co`},"PGHOST no es un pooler"],
  ["host directo de otro proyecto",{PGHOST:`db.${OTHER}.supabase.co`},"PGHOST es de otro proyecto"],
  ["host que no es de Supabase",{PGHOST:`${POOLER}.example.com`},"PGHOST no es un pooler"],
  ["DB con otro host (URL)",{DB:`postgresql://cli_login_postgres.${REF}@db.${OTHER}.supabase.co:5432/postgres`},"DB debe ser exactamente"],
  ["DB clave=valor",{DB:`host=db.${OTHER}.supabase.co dbname=postgres`},"DB debe ser exactamente"],
  ["PGHOSTADDR definido",{PGHOSTADDR:"203.0.113.7"},"PGHOSTADDR no se admite"],
  ["PGSERVICE definido",{PGSERVICE:"otro"},"PGSERVICE no se admite"],
  ["pooler de transacción",{PGPORT:"6543"},"PGPORT debe ser 5432"],
 ];
 for(const [name,env,message] of refused){
  const r=prod(env);
  expect(r.status,name).not.toBe(0);expect(r.stderr,name).toContain(message);
  expect(r.stdout+r.stderr,name).not.toContain("secreto-de-prueba");expect(r.stdout,name).not.toContain("COPIA LISTA");
 }
},60_000);

it("F199-02 · la restauración de producción solo va al clúster desechable de RESTORE_DATA_DIR, comprobado antes de descifrar",()=>{
 const cluster=slash(join(dir,"cluster desechable","pg"));
 // gpg nunca llega a correr si el destino se rechaza; en el caso bueno falla al abrir un archivo que no existe.
 const restore=(env:Record<string,string>)=>{
  for(const f of ["psql-args","createdb-args"])rmSync(join(logs,f),{force:true});
  return run('bash "$1" "$2"',[`${ROOT}/scripts/restore-plain.sh`,slash(join(dir,"no-existe.tar.gpg"))],{GITHUB_ACTIONS:"",PG:"postgresql://postgres@localhost:15432",RESTORE_DATA_DIR:cluster,FAKE_DATA_DIRECTORY:cluster,PGHOSTADDR:"",PGSERVICE:"",PGSERVICEFILE:"",...env},join(dir,"restauraciones"));
 };
 mkdirSync(join(dir,"restauraciones"),{recursive:true});
 const refused:[string,Record<string,string>,string][]=[
  ["sin PG explícito",{PG:""},"PG debe ser explícito"],
  ["host remoto",{PG:"postgresql://postgres@db.example.com:5432"},"PG debe ser explícito"],
  ["sin puerto",{PG:"postgresql://postgres@localhost"},"PG debe ser explícito"],
  ["con contraseña",{PG:"postgresql://postgres:secreto-de-prueba@localhost:15432"},"PG debe ser explícito"],
  ["PGHOSTADDR definido",{PGHOSTADDR:"203.0.113.7"},"PGHOSTADDR no se admite"],
  ["sin RESTORE_DATA_DIR",{RESTORE_DATA_DIR:""},"RESTORE_DATA_DIR"],
  ["data_directory distinto",{FAKE_DATA_DIRECTORY:slash(join(dir,"otro cluster","pg"))},"no es el clúster de RESTORE_DATA_DIR"],
 ];
 for(const [name,env,message] of refused){
  const r=restore(env);const out=r.stdout+r.stderr;
  expect(r.status,name).not.toBe(0);expect(out,name).toContain(`DESTINO RECHAZADO: `);expect(out,name).toContain(message);
  expect(out,name).not.toContain("step=plain.decrypt");expect(out,name).not.toContain("secreto-de-prueba");
  expect(existsSync(join(logs,"createdb-args")),name).toBe(false);
 }
 // El clúster declarado pasa (con barra final y, en Windows, otras mayúsculas) y sigue al descifrado.
 const ok=restore({RESTORE_DATA_DIR:process.platform==="win32"?cluster.toUpperCase()+"/":cluster+"/"});
 const out=ok.stdout+ok.stderr;
 expect(out).toContain("Destino: el clúster desechable de RESTORE_DATA_DIR");expect(out).toContain("step=plain.decrypt");
 expect(out).toMatch(/Carpeta temporal de esta restauración[^\n]*juntia-restore-work\./);
 expect(ok.status).not.toBe(0);expect(out).not.toContain("RESTAURACIÓN LISTA");
 expect(existsSync(join(logs,"createdb-args"))).toBe(false);
},60_000);

it("una instantánea inválida falla con mensaje, sin publicar nada ni dejar temporales",()=>{
 const out=join(dir,"instantanea mala");mkdirSync(out);
 const r=backup({FAKE_SNAPSHOT:"no-es-una-instantanea"},out);
 expect(r.status).not.toBe(0);
 expect(r.stderr).toContain("COPIA FALLIDA: paso=instantanea");
 expect(r.stderr).toContain("identificador de instantánea");
 expect(r.stdout).not.toContain("COPIA LISTA");
 expect(r.stderr).toMatch(/Carpeta temporal de esta copia[^\n]*\.juntia-backup\./);
 expect(outputs(out)).toEqual([]);
},300_000);

it("con PG_BIN inexistente, o sin una herramienta, falla antes de conectar y dice qué falta",()=>{
 const missing=backup({PG_BIN:slash(join(dir,"no existe"))});
 expect(missing.status).not.toBe(0);expect(missing.stderr).toContain("PG_BIN no es una carpeta");
 expect(missing.stdout).not.toContain("COPIA LISTA");
 const noTool=run('source "$1"; pg_tools_init psql herramienta-que-no-existe-juntia',[`${ROOT}/scripts/pg-tools.sh`],{});
 expect(noTool.status).not.toBe(0);expect(noTool.stderr).toContain("FALTA herramienta-que-no-existe-juntia");
},30_000);
