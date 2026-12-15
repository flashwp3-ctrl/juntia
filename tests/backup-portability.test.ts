// @vitest-environment node
// Copia en Windows (quickstart de la 002 §4.4): backup.sh y backup-manifest.sh con un psql que termina cada línea en CRLF,
// como psql.exe, y las herramientas fuera de PATH (PG_BIN). Sin base de datos: psql y pg_dump son falsos; git, tar y gpg,
// reales, con una frase sintética y un GNUPGHOME temporal. Lo de verdad contra PostgreSQL sigue en el job restore-drill.
import {afterAll,beforeAll,expect,it} from "vitest";
import {spawnSync} from "node:child_process";
import {chmodSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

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
const FAKE_PG_DUMP=String.raw`#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$@" > "$FAKE_LOG/pg_dump-args"
out=
while (($#)); do if [[ $1 = -f ]]; then out=$2; shift 2; else shift; fi; done
printf 'INSERT INTO juntia_data.expenses VALUES (1);\n' > "$out"
`;

function run(script:string,args:string[],env:Record<string,string>,cwd=dir){
 return spawnSync(bash,["-c",GNUPG_POSIX+script,"prueba",...args],{cwd,encoding:"utf8",timeout:110_000,
  env:{...process.env,GITHUB_ACTIONS:"true",JUNTIA_BACKUP_PASSPHRASE:PASSPHRASE,GNUPGHOME:gnupg,FAKE_LOG:logs,FAKE_VERSIONS:versions,
   // Con barras de Windows en Windows: pg-tools.sh lo pasa por cygpath.
   PG_BIN:process.platform==="win32"?bin:slash(bin),DB:"postgresql://falso@127.0.0.1:1/postgres",...env}});
}
const backup=(env:Record<string,string>={},cwd=dir)=>run('bash "$1" --mode ci --sha "$2"',[`${ROOT}/scripts/backup.sh`,sha],env,cwd);
const outputs=(folder:string)=>readdirSync(folder).filter(n=>n.startsWith("juntia-")||n.startsWith(".juntia-backup."));

beforeAll(()=>{
 dir=mkdtempSync(join(tmpdir(),"backup-portability-"));
 bin=join(dir,"pg bin");logs=slash(join(dir,"logs"));gnupg=slash(join(dir,"gnupg"));migrations=slash(join(dir,"migrations"));versions=slash(join(dir,"versions.txt"));
 for(const d of [bin,logs,migrations])mkdirSync(d,{recursive:true});
 mkdirSync(gnupg,{recursive:true,mode:0o700});
 writeFileSync(join(bin,"psql"),FAKE_PSQL);writeFileSync(join(bin,"pg_dump"),FAKE_PG_DUMP);
 chmodSync(join(bin,"psql"),0o755);chmodSync(join(bin,"pg_dump"),0o755);
 sha=spawnSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).stdout.trim();
 const names=spawnSync("git",["ls-tree","--name-only",`${sha}:supabase/migrations`],{encoding:"utf8"}).stdout.trim().split("\n").filter(n=>n.endsWith(".sql"));
 writeFileSync(versions,names.map(n=>n.split("_")[0]).sort().join("\n")+"\n");
 // Las migraciones exactas del commit, para --verify, sin depender de cambios locales sin commit.
 const archived=spawnSync(bash,["-c",'git -C "$1" archive "$2" supabase/migrations | tar -xf - -C "$3" --strip-components=2',"prueba",ROOT,sha,migrations],{encoding:"utf8"});
 expect(archived.status,archived.stderr).toBe(0);
},120_000);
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
 // El rol de BACKUP_ROLE llega a pg_dump y a la sesión del manifiesto; la instantánea, sin el CR.
 const dumpArgs=readFileSync(join(logs,"pg_dump-args"),"utf8");
 expect(dumpArgs).toContain("--role=postgres");expect(dumpArgs).toContain("--snapshot=00000003-0000001B-1\n");
 expect(readFileSync(join(logs,"psql-stdin"),"utf8")).toMatch(/set role :"role";[\s\S]*begin isolation level repeatable read read only;/);
 // El .tar.gpg se descifra y trae exactamente data.sql y manifest.txt.
 const archive=slash(join(out,files.find(n=>n.endsWith(".tar.gpg"))!));
 const d=run('printf "%s" "$JUNTIA_BACKUP_PASSPHRASE" | gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 0 -d "$1" | tar -tf -',[archive],{});
 expect(d.status,d.stderr).toBe(0);
 expect(d.stdout.trim().split("\n").sort()).toEqual(["data.sql","manifest.txt"]);
 // backup-manifest.sh --verify, también con CRLF: coincide, y un recuento distinto se rechaza con mensaje.
 const extract=slash(join(dir,"extraida"));mkdirSync(extract);
 expect(run('printf "%s" "$JUNTIA_BACKUP_PASSPHRASE" | gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 0 -d "$1" | tar -xf - -C "$2"',[archive,extract],{}).status).toBe(0);
 const verify=(env:Record<string,string>)=>run('bash "$1" --verify --mode ci --sha "$2" --manifest "$3/manifest.txt" --migrations "$4" --db "$DB" --data "$3/data.sql"',[`${ROOT}/scripts/backup-manifest.sh`,sha,extract,migrations],env);
 const ok=verify({});
 expect(ok.status,ok.stdout+ok.stderr).toBe(0);expect(ok.stdout).toContain("MANIFIESTO COINCIDE");
 const bad=verify({FAKE_COUNT:"3"});
 expect(bad.status).not.toBe(0);expect(bad.stderr).toContain("MANIFIESTO RECHAZADO");expect(bad.stdout).not.toContain("MANIFIESTO COINCIDE");
},120_000);

it("una instantánea inválida falla con mensaje, sin publicar nada ni dejar temporales",()=>{
 const out=join(dir,"instantanea mala");mkdirSync(out);
 const r=backup({FAKE_SNAPSHOT:"no-es-una-instantanea"},out);
 expect(r.status).not.toBe(0);
 expect(r.stderr).toContain("COPIA FALLIDA: paso=instantanea");
 expect(r.stderr).toContain("identificador de instantánea");
 expect(r.stdout).not.toContain("COPIA LISTA");
 expect(outputs(out)).toEqual([]);
},120_000);

it("con PG_BIN inexistente, o sin una herramienta, falla antes de conectar y dice qué falta",()=>{
 const missing=backup({PG_BIN:slash(join(dir,"no existe"))});
 expect(missing.status).not.toBe(0);expect(missing.stderr).toContain("PG_BIN no es una carpeta");
 expect(missing.stdout).not.toContain("COPIA LISTA");
 const noTool=run('source "$1"; pg_tools_init psql herramienta-que-no-existe-juntia',[`${ROOT}/scripts/pg-tools.sh`],{});
 expect(noTool.status).not.toBe(0);expect(noTool.stderr).toContain("FALTA herramienta-que-no-existe-juntia");
},30_000);
