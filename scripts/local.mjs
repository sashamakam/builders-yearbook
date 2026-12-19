// Adapters for disposable local QA. Never bundled into the production Worker.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readFile,writeFileSync,existsSync,mkdirSync,rmSync,readdirSync} from 'node:fs';
import {extname,resolve,sep} from 'node:path';
export function environment(folder){
 mkdirSync(folder,{recursive:true});
 const sql=new DatabaseSync(folder+'/test.sqlite');
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
 const DB={prepare(stmt){return {bind(...args){
  const prepared=sql.prepare(stmt);
  return {first:async()=>prepared.get(...args),all:async()=>({results:prepared.all(...args)}),execute:()=>{
     const results=prepared.all(...args);
     return {results,meta:{changes:sql.prepare('SELECT changes() AS n').get().n}};
  }};
 }}},async batch(ops){sql.exec('BEGIN');try{const r=ops.map(op=>op.execute());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}},close:()=>sql.close()};
 const pathFor=k=>folder+'/'+encodeURIComponent(k);
 const BUCKET={async put(k,b){writeFileSync(pathFor(k),b)},async get(k){return existsSync(pathFor(k))?{body:readFileSync(pathFor(k))}:null},async delete(keys){keys.forEach(k=>rmSync(pathFor(k),{force:true}))}};
 const ASSETS={async fetch(req){
  const file=resolve('public','.'+decodeURIComponent(new URL(req.url).pathname));
  const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4'}[extname(file)];
  if(!mime||!file.startsWith(resolve('public')+sep)||!existsSync(file))return new Response('Not found',{status:404});
  const b=await new Promise((ok,fail)=>readFile(file,(e,b)=>e?fail(e):ok(b)));
  const headers={'content-type':mime,'accept-ranges':'bytes','cache-control':'no-cache'};
  const range=req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){const start=+range[1],end=range[2]?Math.min(+range[2],b.length-1):b.length-1;
    return new Response(b.subarray(start,end+1),{status:206,headers:{...headers,'content-range':'bytes '+start+'-'+end+'/'+b.length}})}
  return new Response(b,{headers});
 }};
 return {DB,BUCKET,ASSETS};
}
