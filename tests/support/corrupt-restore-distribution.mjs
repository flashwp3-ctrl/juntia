// 008 · T040 · N12 (ADR-021 §7.4; research R11): una copia alterada por cada invariante nuevo de check-invariants.sql,
// solo sobre el respaldo sintético del ensayo, con el hash recalculado por este. Nunca un respaldo real.
import {readFileSync,writeFileSync} from 'node:fs';
import {distributionCorruptions,corruptDistributionDump} from './restore-distribution.mjs';
if(process.env.GITHUB_ACTIONS!=='true'||new URL(process.env.DB_URL).hostname!=='127.0.0.1')throw new Error('Runner only');
const [dump,state,kind]=process.argv.slice(2);
if(dump==='--list')for(const [rule,marker] of Object.entries(distributionCorruptions))console.log(rule+'|'+(marker??'constraint'));
else {
 const {distributionFixture}=JSON.parse(readFileSync(state,'utf8'));
 if(!distributionFixture)throw new Error('Missing synthetic distribution fixture');
 writeFileSync(dump,corruptDistributionDump(readFileSync(dump,'utf8'),distributionFixture,kind),{mode:0o600});
}
