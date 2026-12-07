import fs from 'node:fs';
import ts from '/home/ranveer/app/fresno-events/node_modules/typescript/lib/typescript.js';
const root='/home/ranveer/app/fresno-events';
const dir=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const shared='file://'+root+'/packages/shared/dist/index.js';
const transpile=s=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const source=fs.readFileSync(root+'/apps/api/src/routes/review/mappers.utils.ts','utf8');
fs.writeFileSync(dir+'/slug-functions.mjs',transpile(`import {pacificTimeBucketKey} from '${shared}';\n`+source.slice(source.indexOf('const DEFAULT_SLUG_MAX_LENGTH'))));
for(const name of ['slug-audit','queue-audit']){
 let s=fs.readFileSync(root+'/apps/api/src/routes/review/'+name+'.utils.ts','utf8');
 s=s.replaceAll('"@fresno-events/shared"',JSON.stringify(shared)).replaceAll('"@/routes/review/mappers.utils"','"./slug-functions.mjs"').replaceAll('"@/routes/review/slug-audit.utils"','"./slug-audit.mjs"');
 fs.writeFileSync(dir+'/'+name+'.mjs',transpile(s));
}
