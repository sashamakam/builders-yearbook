const query=(db,sql,...args)=>db.prepare(sql).bind(...args);
const safeHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const json=(data,status=200)=>Response.json(data,{status,headers:safeHeaders});
function check(condition,message='Invalid request.',status=400) {
 if(!condition) throw Object.assign(new Error(message),{status});
}
const html=(body,status=200)=>new Response(body,{status,headers:{...safeHeaders,'Content-Type':'text/html;charset=utf-8',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'" }});
function escapeMeta(s){return String(s).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')}
function isEditor(req,env){
 // Only the Sites dispatch layer establishes these request headers.
 const id=req.headers.get('oai-authenticated-user-id'), email=req.headers.get('oai-authenticated-user-email')?.toLowerCase();
 const granted=[env.OWNER_EMAIL,env.COLEAD_EMAIL].some(value=>value&&value.trim().toLowerCase()===email);
 return id&&email&&granted?id:null;
}
async function digest(s){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
async function consume(db,req,env,action,limit){
 const stamp=Date.now(),window=Math.floor(stamp/3600000),ip=req.headers.get('cf-connecting-ip');
 const key=await digest([env.THROTTLE_SALT||'yearbook-26',ip||'shared',window,action].join(':'));
 const result=await db.batch([
  query(db,'DELETE FROM limits WHERE expires < ?',stamp),
  query(db,'INSERT INTO limits(key,expires,hits) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits',key,(window+1)*3600000)
 ]);
 check(result[1].results[0].hits<=(ip?limit:limit*30),'Too many attempts. Please try again in an hour.',429);
}
async function body(req,multipart=false){
 const max=multipart?7*1024*1024:48000;
 const type=req.headers.get('content-type')||'';
 check(multipart?type.startsWith('multipart/form-data;'):type.startsWith('application/json'),'Unsupported input.',415);
 check(+req.headers.get('content-length')<=max,'This upload is too large.',413);
 const reader=req.body?.getReader(),chunks=[];let size=0;
 check(reader);
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;check(size<=max,'This upload is too large.',413);chunks.push(value)}
 try{
   const r=new Response(new Blob(chunks),{headers:{'Content-Type':type}});
   const data=multipart?await r.formData():await r.json();
   if(data&&typeof data==='object'&&!Array.isArray(data))return data;
 }catch{}
 check(false,'Unreadable submission.');
}
function readObject(s){try{const p=JSON.parse(s);if(p&&typeof p==='object'&&!Array.isArray(p))return p}catch{}check(false,'Invalid project data.')}
function clean(s,max=1000){
 check(typeof s==='string'&&s.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s),'Please check text lengths and remove control characters.');
 return s.trim();
}
function validate(p,old=null){
 const data={...old};
 for(const [k,n] of Object.entries(limits))if(k!=='note'||old)data[k]=clean(p[k]??old?.[k]??'',n);
 const legacy=!!old?.artwork;
 for(const k of ['chapter','layout','palette','x','y'])data[k]=p[k]??(k==='x'||k==='y'?50:null);
 data.fallback=p.fallback===true;
 data.status=clean(p.status??'',50); data.workshop=clean(p.workshop??'',100);
 check(!data.workshop||workshops.includes(data.workshop),'Unknown workshop.');
 check(Number.isInteger(data.layout)&&layouts[data.layout]&&Number.isInteger(data.palette)&&palettes[data.palette],'Choose a page layout and colour.');
 check([data.x,data.y].every(v=>Number.isInteger(v)&&v>=0&&v<=100),'Invalid crop.');
 const problems=issues(data);
 if(legacy&&!data.status)delete problems.status;
 check(!Object.keys(problems).length,Object.values(problems)[0]);
 if(old&&old.url!==data.url)data.linkText='';
 return data;
}
function checkJPEG(a) {
 // Studio exports a static JPEG. Reject metadata, unexpected frames and oversized rasters.
 if(a[0]!==255||a[1]!==216||a.at(-2)!==255||a.at(-1)!==217)return false;
 let i=2,valid=false;
 while(i+4<a.length){
  if(a[i++]!==255)return false;
  const marker=a[i++],n=(a[i]<<8)+a[i+1];
  if(n<2||i+n>=a.length||marker===225||marker===254)return false;
  if(marker===192||marker===194){
   const w=(a[i+5]<<8)+a[i+6],h=(a[i+3]<<8)+a[i+4];
   if(n<11||valid||w<1||h<1||w>2048||h>2048)return false;
   valid=true;
  }
  if(marker===218)return valid&&i+n+2<a.length;
  i+=n;
 }
 return false;
}
async function mediaParts(form,photo=false){
 const parts=[];
 for(const [key,f] of form){
  if(typeof f==='string'){check(['data','trap','revisionToken'].includes(key));continue}
  check((photo?key==='cover':['cover','shot'].includes(key))&&parts.filter(p=>p.key===key).length<(key==='cover'?1:4),'Use one cover and up to four screenshots.');
  check(f.type==='image/jpeg'&&f.size>0&&f.size<=1250000,'Use a compressed image under 1.25 MB.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  check(checkJPEG(bytes),'The image could not be verified. Try exporting it again.');
  let cleanBytes;
  try{cleanBytes=imageCodec.reencode(bytes)}catch{check(false,'The image could not be decoded. Please export it as a JPEG again.')}
  check(cleanBytes.length<=1250000&&checkJPEG(cleanBytes),'Please submit a smaller image.');
  parts.push({key,bytes:cleanBytes,file:crypto.randomUUID()+'.jpg'});
 }
 return parts;
}
async function upload(bucket,group,id,parts,save){
 const keys=[];
 try{
  for(const part of parts){
    const key=group+'/'+id+'/'+part.file;
    await bucket.put(key,part.bytes,{httpMetadata:{contentType:'image/jpeg'}});
    keys.push(key);part.path='/media/'+key;
  }
  return await save();
 }catch(err){
  // Clean up failed uploads. Never remove an object on an ambiguous DB timeout.
  if(keys.length&&(keys.length<parts.length||err.status===409))await bucket.delete(keys).catch(()=>{});
  throw err;
 }
}
const audit=(db,actor,id,event,detail='')=>query(db,'INSERT INTO journal(edition,entry,actor,event,detail,stamp) SELECT ?,?,?,?,?,? WHERE changes()=1',edition,id,actor,event,detail,Date.now());
async function save(db,statement,log) {
 const [result]=await db.batch([statement,log]);
 check(result.meta.changes===1,'This item has changed. Refresh and try again.',409);
 return json({ok:true});
}
async function settings(db){
 const row=await query(db,'SELECT config,revision FROM preferences WHERE edition=?',edition).first();
 return {...JSON.parse(row.config),revision:row.revision};
}
// Public contact links are curated independently of submission data and login
// identities. Never publish a stale address if the credited builder changes.
function addProjectContacts(projects,raw){
 let contacts;
 try{contacts=JSON.parse(raw||'{}')}catch{return}
 for(const p of projects){
   const record=contacts?.[p.id];
   if(!Array.isArray(record)||record[0]!==p.builder)continue;
   const email=record[1];
   if(typeof email==='string'&&email.length<=254&&/^[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[a-zA-Z]{2,}$/.test(email))p.contactEmail=email;
 }
}
async function catalogue(db,admin,contacts){
 const config=await settings(db);
 const sql=admin?'SELECT id,content,position,published,submitted,updated,revision,state,feedback,consent,receipt_hash IS NOT NULL AS student FROM entries WHERE edition=?':"SELECT id,content,position,published FROM entries WHERE edition=? AND state='published'";
 const {results}=await query(db,sql,edition).all();
 const projects=arrange(results.map(({content,...fields})=>({...JSON.parse(content),...fields})),config.order);
 const photos=(await query(db,'SELECT id,src,alt,position,visible,revision FROM photographs WHERE edition=?'+(admin?'':' AND visible=1')+' ORDER BY position,id',edition).all()).results;
 for(const photo of photos)if(photoSources[photo.src])photo.src='/media/gallery/'+photo.id+'.jpg';
 if(!admin)addProjectContacts(projects,contacts);
 const data={projects,photos,settings:config};
 if(admin)data.journal=(await query(db,'SELECT entry,event,detail,stamp,actor FROM journal WHERE edition=? ORDER BY seq DESC LIMIT 500',edition).all()).results;
 return json(data);
}
async function submit(req,env) {
 const db=env.DB;
 check(whenOpen(await settings(db)),'Submissions are closed.',403);
 await consume(db,req,env,'submit',12);
 const form=await body(req,true);
 check(!form.get('trap'));
 const raw=readObject(form.get('data')),data=validate(raw);
 check(raw.consent===true,'Please confirm your permission to share this work.');
 const parts=await mediaParts(form);
 const token=form.get('revisionToken')||crypto.randomUUID()+crypto.randomUUID();
 check(typeof token==='string'&&/^[0-9a-f-]{72}$/.test(token));
 const hash=await digest(token);
 const original=form.get('revisionToken')?await query(db,"SELECT id,revision FROM entries WHERE edition=? AND receipt_hash=? AND state='changes'",edition,hash).first():null;
 check(!form.get('revisionToken')||original,'No revision is currently requested.',409);
 const stamp=Date.now(),slug=data.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,50).replace(/-$/,'')||'project';
 const id=original?.id||slug+'-'+crypto.randomUUID().slice(0,12);
 data.date=new Date(stamp).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
 return upload(env.BUCKET,'work',id,parts,async()=>{
  data.cover=parts.find(p=>p.key==='cover')?.path||'';
  data.images=parts.filter(p=>p.key==='shot').map(p=>p.path);
  const content=JSON.stringify(data);
  const op=original?
   query(db,"UPDATE entries SET content=?,updated=?,state='pending',consent=?,feedback='',revision=revision+1 WHERE id=? AND state='changes' AND revision=?",content,stamp,stamp,id,original.revision):
   query(db,"INSERT INTO entries(id,edition,state,content,position,receipt_hash,submitted,updated,consent) VALUES(?,?,'pending',?,(SELECT coalesce(max(position),0)+100 FROM entries WHERE edition=?),?,?,?,?)",id,edition,content,edition,hash,stamp,stamp,stamp);
  await save(db,op,audit(db,'Student',id,original?'Revised':'Submitted'));
  return json({id,token},201);
 });
}
async function moderate(req,env,actor,path) {
 const db=env.DB;
 if(path==='/api/admin'&&req.method==='GET')return catalogue(db,true);
 check(req.method==='POST','Method not supported.',405);
 if(path==='/api/admin/photo'){
   const form=await body(req,true),parts=await mediaParts(form,true),id=crypto.randomUUID();
   const alt=clean(readObject(form.get('data')).alt,250);check(alt&&parts.length===1,'Choose a photo and write a caption.');
   return upload(env.BUCKET,'memory',id,parts,()=>save(db,query(db,'INSERT INTO photographs(id,edition,src,alt,position) VALUES (?,?,?,?,(SELECT coalesce(max(position),0)+1 FROM photographs))',id,edition,parts[0].path,alt),audit(db,actor,id,'Added photograph')));
 }
 const b=await body(req);
 if(path==='/api/admin/settings'){
   const {open,deadline,order,revision}=b;
   check(typeof open==='boolean'&&Number.isSafeInteger(deadline)&&deadline>=0&&deadline<8640000000000000&&Array.isArray(order)&&order.length===categories.length&&categories.every((_,i)=>order.includes(i)),'Check the deadline and chapter order.');
   return save(db,query(db,'UPDATE preferences SET config=?,revision=revision+1 WHERE edition=? AND revision=?',JSON.stringify({open,deadline,order}),edition,revision),audit(db,actor,'Settings','Updated settings',JSON.stringify({open,deadline,order})));
 }
 const id=clean(b.id,100);
 if(path==='/api/admin/memory'){
   const alt=clean(b.alt,250);
   check(alt&&[0,1].includes(b.visible)&&Number.isSafeInteger(b.position));
   return save(db,query(db,'UPDATE photographs SET visible=?,alt=?,position=?,revision=revision+1 WHERE edition=? AND id=? AND revision=?',b.visible,alt,b.position,edition,id,b.revision),audit(db,actor,id,b.visible?'Updated photograph':'Hid photograph'));
 }
 check(path==='/api/admin/edit','Not found.',404);
 const old=await query(db,'SELECT state,content,revision FROM entries WHERE edition=? AND id=?',edition,id).first();
 check(old,'Entry not found.',404);
 const actions={pending:['published','rejected','changes'],changes:['pending','rejected'],rejected:['pending'],published:['unpublished'],unpublished:['published']};
 check(old.state===b.state||actions[old.state].includes(b.state),'Invalid moderation action.',409);
 const data=validate(b.data,JSON.parse(old.content));
 check(Number.isSafeInteger(b.position)&&Math.abs(b.position)<100000000,'Check the project order.');
 const note=clean(b.note??'',2000), feedback=b.state==='changes'?clean(b.feedback??'',1000):'';
 check(b.state!=='changes'||feedback,'Add instructions for the builder.');
 const event=b.state===old.state?'Edited':old.state+' → '+b.state;
 return save(db,query(db,`UPDATE entries SET content=?,position=?,state=?,feedback=?,updated=?,revision=revision+1,
 published=CASE WHEN ?='published' THEN COALESCE(published,?) ELSE published END WHERE edition=? AND id=? AND revision=? AND state=?`,
 JSON.stringify(data),b.position,b.state,feedback,Date.now(),b.state,Date.now(),edition,id,b.revision,old.state),audit(db,actor,id,event,note));
}
async function media(path,env,actor){
 const frame=path.match(/^\/media\/gallery\/(frame-\d+)\.jpg$/);
 if(frame){
   // Check visibility on every read, even for an object already in storage.
   const row=await query(env.DB,'SELECT src,visible FROM photographs WHERE edition=? AND id=?',edition,frame[1]).first();
   const hash=row&&photoSources[row.src];
   check(hash&&(row.visible||actor),'Not found.',404);
   const key='gallery/'+edition+'/'+hash+'.jpg';
   const file=await env.BUCKET.get(key);
   let bytes=file?.body;
   if(!bytes){
     bytes=Uint8Array.from(atob(photoBytes[hash]),ch=>ch.charCodeAt(0));
     await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'}});
   }
   return new Response(bytes,{headers:{...safeHeaders,'Content-Type':'image/jpeg'}});
 }
 const [,group,id]=path.match(/^\/media\/(work|memory)\/([a-z0-9-]+)\/[a-f0-9-]{36}\.jpg$/)||[];
 check(id,'Not found.',404);
 const db=env.DB;
 if(group==='work'){
   const row=await query(db,'SELECT content,state FROM entries WHERE edition=? AND id=?',edition,id).first();
   check(row&&(row.state==='published'||actor),'Not found.',404);
   const p=JSON.parse(row.content);
   check(p.cover===path||p.images.includes(path),'Not found.',404);
 }else{
   const row=await query(db,'SELECT visible FROM photographs WHERE edition=? AND id=? AND src=?',edition,id,path).first();
   check(row&&(row.visible||actor),'Not found.',404);
 }
 const file=await env.BUCKET.get(path.slice(7));check(file,'Not found.',404);
 return new Response(file.body,{headers:{...safeHeaders,'Content-Type':'image/jpeg'}});
}
async function route(req,env){
 const url=new URL(req.url),path=url.pathname,actor=isEditor(req,env),db=env.DB;
 const admin=['/admin','/admin/','/admin.js'].includes(path)||path.startsWith('/api/admin');
 if(admin&&!actor){
   if(path==='/admin'||path==='/admin/'){
     if(!req.headers.get('oai-authenticated-user-id'))return new Response(null,{status:302,headers:{...safeHeaders,Location:'/signin-with-chatgpt?return_to=%2Fadmin'}});
     return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><main class="wrap section"><h1>Private dashboard</h1><p>This account does not have co-lead access.</p><a class="btn" target="_top" href="/signout-with-chatgpt?return_to=%2Fadmin">Switch accounts</a> <a class="btn" href="/">Yearbook</a></main>',403);
   }
   return json({error:'Co-lead access required.'},403);
 }
 if(req.method==='POST'){
  check(req.headers.get('origin')===url.origin&&req.headers.get('x-yearbook')==='2026','Open the yearbook in a new tab to continue.',403);
 }else check(['GET','HEAD'].includes(req.method),'Method not supported.',405);
 if(path==='/admin.js')return new Response(ADMIN_JS,{headers:{...safeHeaders,'Content-Type':'text/javascript; charset=utf-8'}});
 if(path==='/admin'||path==='/admin/'){
   const response=html(ADMIN_HTML);
   response.headers.append('Content-Security-Policy', "frame-ancestors 'none'");
   response.headers.set('X-Frame-Options','DENY');
   return response;
 }
 if(path.startsWith('/media/'))return media(path,env,actor);
 if(path.startsWith('/api/')){
   await ensureEdition(db);
   if(admin)return moderate(req,env,actor,path);
   if(path==='/api/catalogue'&&req.method==='GET')return catalogue(db,false,env.PUBLIC_PROJECT_CONTACTS);
   if(path==='/api/submit'&&req.method==='POST')return submit(req,env);
   if(path==='/api/status'&&req.method==='POST'){
     await consume(db,req,env,'status',120);
     const {token}=await body(req);
     check(typeof token==='string'&&/^[a-f0-9-]{72}$/.test(token),'Invalid reference.',404);
     const row=await query(db,'SELECT id,state,feedback FROM entries WHERE edition=? AND receipt_hash=?',edition,await digest(token)).first();
     check(row,'Reference not found.',404);
     return json(row);
   }
   return json({error:'Not found.'},404);
 }
 if(path==='/'||path==='/index.html'||path.startsWith('/project/')){
   let title="The Builders’ Yearbook · MIT Manipal 2026",desc='Ideas, experiments and projects from the OpenAI Student Collective at MIT Manipal.',image='/assets/robot-hand-jacket.webp';
   if(path.startsWith('/project/')){
     await ensureEdition(db);
     const p=await query(db,"SELECT content FROM entries WHERE edition=? AND id=? AND state='published'",edition,path.slice(9)).first();
     if(!p)return html('<title>Project unavailable</title><a href="/#archive">View published projects</a>',404);
     const project=JSON.parse(p.content);title=project.name+' by '+project.builder+' · The Builders’ Yearbook';desc=project.tagline;image=source(project);
   }
   return html(PAGE.replaceAll('%%TITLE%%',()=>escapeMeta(title)).replaceAll('%%DESC%%',()=>escapeMeta(desc)).replace('%%ART%%',()=>escapeMeta(url.origin+image)).replace('%%URL%%',()=>escapeMeta(url.origin+path)));
 }
 if(env.ASSETS)return env.ASSETS.fetch(req);
 return json({error:'Not found.'},404);
}
export default {async fetch(req,env){
 try{return await route(req,env)}catch(e){return json({error:e.status?e.message:'The yearbook is unavailable. Please try again shortly.'},e.status||503)}
}};
