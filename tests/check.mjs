// Each stage loads its own terrain and physics profile in a fresh process.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
function run(...args){execFileSync(process.execPath,args,{cwd,stdio:'inherit'})}
run('tests/geometry.mjs');
for(const stage of ['pass','knife']){
 const query='?stage='+stage;
 run('--input-type=module','-e',`globalThis.location={search:'${query}'};await import('./tests/stage.mjs');await import('./tests/handling.mjs')`);
 run('tests/cameras.mjs',query);
 run('tests/race.mjs',stage);
 run('tests/menu.mjs',query);
}
