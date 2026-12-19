import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import {environment} from '../scripts/local.mjs';
import app from '../dist/server/index.js';
import {categories,contents,selectProjects,surprise,source,issues,validLink,arrange} from '../public/catalogue.js';
import {sheetGeometry} from '../public/paper-motion.mjs';
const origin='https://yearbook.test';
const identity=(email='owner@example.test')=>({'oai-authenticated-user-id':'test-0001','oai-authenticated-user-email':email});
const fixture={name:'Example lab <model>',builder:'Test A, Test B',tagline:'A test page',description:'A portable fixture for the yearbook.',chapter:1,status:'Prototype',layout:1,palette:3,consent:true,tech:'Test Kit',github:'https://github.com/example/repository'};
import jpeg from 'jpeg-js';
const photo=jpeg.encode({width:32,height:32,data:Buffer.alloc(32*32*4,180)},55).data;
function form(data,bytes,token){
 const f=new FormData();f.set('data',JSON.stringify(data));
 if(bytes)f.append('cover',new Blob([bytes],{type:'image/jpeg'}),'a.jpg');
 if(token)f.set('revisionToken',token);
 return f;
}
function setup(t){
 const folder=mkdtempSync(tmpdir()+'/yb-test-');const local=()=>Object.assign(environment(folder),{OWNER_EMAIL:'owner@example.test'});let env=local();
 t.after(()=>{env.DB.close();rmSync(folder,{recursive:true,force:true})});
 const request=(path,input,headers={})=>{
   const method=input===undefined?'GET':'POST',isForm=input instanceof FormData;
   const args={method,headers:{origin,'x-yearbook':'2026','cf-connecting-ip':'192.0.2.1',...(!isForm&&{'content-type':'application/json'}),...headers}};
   if(method==='POST')args.body=isForm?input:JSON.stringify(input);
   return app.fetch(new Request(origin+path,args),env);
 };
 const get=async()=> (await request('/api/catalogue')).json();
 const admin=async()=> (await request('/api/admin',undefined,identity())).json();
 const update=(p,state,changes={})=>request('/api/admin/edit',{id:p.id,data:p,state,position:p.position,revision:p.revision,...changes},identity());
 const send=(p=fixture,bytes,token)=>request('/api/submit',form(p,bytes,token));
 const restart=()=>{env.DB.close();env=local()};
 return {get,admin,update,request,send,restart,env};
}
test('All chapters skip empty groups and jump to the first project with the right page numbers',async t=>{
 const {projects,settings}=await setup(t).get();
 for(const order of [settings.order,settings.order.slice().reverse()]){
   for(const first of [true,false]){
    const items=arrange(projects.filter(p=>first||p.chapter!==1),order);
    const table=contents(items,order);
    assert.equal(table.length,first?8:7);let i=0;
    for(const entry of table){
      assert.equal(entry.first,i);assert.equal(entry.page,3+2*i);
      assert.equal(items[i].chapter,entry.chapter);assert.equal(entry.count,items.filter(p=>p.chapter===entry.chapter).length);
      i+=entry.count;
    }
    assert.equal(i,items.length);
   }
 }
});
test('Archive search, combined filters, dates, names, no results, random exclusion and physical sheet endpoints',async t=>{
 const {projects}=await setup(t).get();
 for(const word of ['Studio 0','Atlas','fictional','workshop'])assert.ok(selectProjects(projects,word,new Set(),'book').find(p=>p.id==='demo-0'));
 const selected=selectProjects(projects,'',new Set([2,5]),'recent');assert.ok(selected.length>2&&selected.every((p,i)=>[2,5].includes(p.chapter)&&(!i||selected[i-1].published>=p.published)));
 const az=selectProjects(projects,'',new Set(),'title');assert.equal(az[0].id,'demo-0');
 assert.equal(selectProjects(projects,'doesnotexist',new Set(),'book').length,0);
 for(const p of projects)assert.notEqual(surprise(projects,p.id).id,p.id);
 assert.equal(surprise([],''),undefined);
 for(const width of [1440,1280,1024,768,430,390,375]){
  for(const frac of [0,.25,.5,.75,1]){
   const arc=sheetGeometry(frac,width/2,10);assert.ok(Math.abs(arc.reduce((n,g)=>n+g.width,0)-width/2)<.01);
   const tip=arc.at(-1);if(frac===0||frac===1)assert.ok(Math.abs(tip.x+Math.cos(tip.angle)*tip.width-(frac?-1:1)*width/2)<.01);
  }
 }
});
test('Only an authenticated allowlisted visitor can load private code, data or mutations',async t=>{
 const {request,env}=setup(t);
 const anon=await request('/admin');assert.equal(anon.status,302);assert.equal(anon.headers.get('location'),'/signin-with-chatgpt?return_to=%2Fadmin');
 for(const h of [{},identity('other@example.org'),{'oai-authenticated-user-email':'owner@example.test'}]){
  for(const path of ['/api/admin','/admin.js','/api/admin/settings','/api/admin/edit','/api/admin/memory','/api/admin/photo']){
   assert.equal((await request(path,undefined,h)).status,403);
   assert.equal((await request(path,{},h)).status,403);
  }
 }
 assert.equal((await request('/admin',undefined,identity('other@example.org'))).status,403);
 assert.equal((await request('/admin',undefined,identity())).status,200);
 delete env.OWNER_EMAIL;
 assert.equal((await request('/api/admin',undefined,identity())).status,403);
 env.OWNER_EMAIL='  OWNER@example.test  ';
 assert.equal((await request('/api/admin',undefined,identity())).status,200);
 assert.equal((await request('/admin.js',undefined,identity())).status,200);
 assert.equal((await request('/api/admin/edit',{}, {...identity(),origin:'https://not-the-site.test'})).status,403);
 assert.equal((await request('/api/admin/settings',{}, {...identity(),'x-yearbook':''})).status,403);
 env.COLEAD_EMAIL='second@example.net';assert.equal((await request('/admin',undefined,identity('second@example.net'))).status,200);
});
test('Submission validation, supporting material, consent, URL safety, rate limit and bad uploads',async t=>{
 const {send,get,request}=setup(t);
 for(const field of ['builder','name','description','tagline','status'])assert.ok(issues({...fixture,[field]:''})[field]);
 for(const url of ['data:text/html,bad','javascript:alert(1)','ftp://example.org','https://user:pass@example.org'])assert.ok(!validLink(url));
 for(const extra of [{builder:''},{name:'x'.repeat(81)},{consent:false},{chapter:20},{layout:10},{palette:-1},{tags:'x'.repeat(201)},{url:'javascript:alert(1)'},{github:'https://example.org/not/github'}])assert.equal((await send({...fixture,...extra})).status,400);
 assert.equal((await send(fixture,new Uint8Array([255,216,255,217]))).status,400);
 assert.equal((await send(fixture,new Uint8Array(1260000))).status,400);
 const f=form(fixture);f.append('trap','junk');assert.equal((await request('/api/submit',f)).status,400);
 assert.equal((await send()).status,429);assert.equal((await get()).projects.length,41);
});
test('Real submission persists across restart, image is private until approved, edits publish immediately and unpublishing is reversible',async t=>{
 const {request,send,get,admin,update,restart}=setup(t);
 const res=await send({...fixture,github:'',note:'inject',state:'published',artwork:'untrusted',feedback:'inject'},photo);
 assert.equal(res.status,201);const {id,token}=await res.json();
 restart();
 const item=async()=>(await admin()).projects.find(q=>q.id===id);
 let p=await item();assert.ok(p.cover);assert.equal(p.state,'pending');assert.ok(!p.artwork&&!p.note&&!p.feedback);
 const status=async()=>(await request('/api/status',{token})).json();
 assert.equal((await status()).state,'pending');
 assert.equal((await request('/api/status',{token:'1'.repeat(72)})).status,404);
 assert.equal((await request(p.cover)).status,404);assert.equal((await request('/project/'+p.id)).status,404);
 assert.equal((await request(p.cover,undefined,identity('stranger@example.org'))).status,404);
 assert.equal((await request(p.cover,undefined,identity())).status,200);assert.equal((await get()).projects.length,41);
 assert.equal((await update(p,'published',{note:'Private note N37'})).status,200);
 assert.equal((await update(p,'rejected')).status,409);
 assert.equal((await status()).state,'published');
 const published=await get();assert.equal(published.projects.length,42);
 const string=JSON.stringify(published);for(const hidden of ['Private note N37',token])assert.ok(!string.includes(hidden));
 for(const key of ['receipt_hash','consent','feedback','journal','actor','revision','state'])assert.ok(!published.projects.some(q=>Object.hasOwn(q,key)),key);
 assert.ok(!Object.hasOwn(published,'journal'));
 assert.ok((await admin()).journal.some(e=>e.detail==='Private note N37'));
 assert.equal((await request(p.cover)).status,200);
 const meta=await(await request('/project/'+id)).text();assert.ok(meta.includes('&#60;model&#62;'));assert.ok(!meta.includes('<model>'));
 p=await item();const edited={...p,name:'An edited entry',chapter:6,palette:0,layout:2};
 assert.equal((await update(edited,'published',{position:0})).status,200);
 const changed=await get(),index=contents(changed.projects,changed.settings.order).find(c=>c.chapter===6).first;
 assert.equal(changed.projects[index].id,id);assert.equal(changed.projects[index].name,edited.name);
 assert.equal((await update(await item(),'unpublished')).status,200);
 assert.equal((await request(p.cover)).status,404);assert.equal((await get()).projects.length,41);
 assert.equal((await update(await item(),'published')).status,200);
 assert.equal((await get()).projects.length,42);
});
test('Requested revisions require the receipt, keep the slug and return to private review. Rejected work stays private.',async t=>{
 const {request,update,send,admin,get}=setup(t);
 const {id,token}=await (await send()).json();
 const item=async()=>(await admin()).projects.find(q=>q.id===id);
 assert.equal((await update(await item(),'changes',{feedback:'Add a demo',note:'Not for public display'})).status,200);
 const status=await(await request('/api/status',{token})).json();
 assert.deepEqual(status,{id,state:'changes',feedback:'Add a demo'});
 assert.equal((await send(fixture,null,'2'.repeat(72))).status,409);
 const revised=await send({...fixture,name:'Revision'},null,token);
 assert.equal(revised.status,201);assert.equal((await revised.json()).id,id);
 assert.equal((await item()).state,'pending');assert.equal((await item()).name,'Revision');
 assert.equal((await send(fixture,null,token)).status,409);
 assert.equal((await update(await item(),'rejected')).status,200);
 assert.equal((await get()).projects.length,41);
 assert.equal((await request('/project/'+id)).status,404);
 assert.equal((await update(await item(),'published')).status,409);
 assert.equal((await update(await item(),'pending')).status,200);
});
test('Opening and closing submissions, deadline, chapter order, original project edits and photograph management persist',async t=>{
 const {request,admin,send,get,update,restart}=setup(t);
 const config=async changes=>request('/api/admin/settings',{...(await admin()).settings,...changes},identity());
 assert.equal((await config({order:[0,0]})).status,400);
 assert.equal((await config({open:false})).status,200);assert.equal((await send()).status,403);
 assert.equal((await config({open:true,deadline:Date.now()-1})).status,200);assert.equal((await send()).status,403);
 assert.equal((await config({deadline:0,order:[7,6,5,4,3,2,1,0]})).status,200);assert.equal((await get()).projects[0].chapter,7);
 for(const p of (await admin()).projects)assert.equal((await update(p,'published')).status,200,p.id);
 const photos=async()=>(await get()).photos;
 const add=await request('/api/admin/photo',form({alt:'QA only'},photo),identity());assert.equal(add.status,200);
 let p=(await photos()).at(-1);assert.equal((await photos()).length,9);
 assert.equal((await request(p.src)).status,200);
 assert.equal((await request('/api/admin/memory',{...p,visible:0},identity())).status,200);
 restart();assert.equal((await photos()).length,8);assert.equal((await request(p.src)).status,404);
 p=(await admin()).photos.find(x=>x.id===p.id);
 assert.equal((await request('/api/admin/memory',{...p,visible:1,position:0,alt:'Updated'},identity())).status,200);
 assert.equal((await photos())[0].alt,'Updated');
});
test('Shared project, spread and archive components escape untrusted fields and preserve layout and palette selections',async t=>{
 globalThis.matchMedia=()=>({matches:false});
 const core=await import('../public/common.js');
 const {projects}=await setup(t).get();
 for(const p of projects){
  assert.match(core.card(p,1),new RegExp('/#project/'+p.id));assert.ok(core.spread(p,1,41).includes(source(p)));
  assert.ok(core.detail(p).includes(core.esc(p.note)));
 }
 for(let palette=0;palette<6;palette++)for(let layout=0;layout<3;layout++){
  const p={...fixture,palette,layout,builder:'<script>bad</script>',name:'a'.repeat(80),description:'x'.repeat(1600),id:'a'};
  for(const html of [core.card(p,1,true),core.spread(p,1,1),core.detail(p)])assert.ok(!html.includes('<script>'));
  assert.ok(core.spread(p,1,1).includes('layout'+layout));
  assert.ok(existsSync('public'+source(p)));
 }
});

test('A submission without media or URLs stays private across restart, then receives chapter art on approval',async t=>{
 const {get,admin,send,update,restart}=setup(t);
 const res=await send({...fixture,github:'',problem:'Measure a signal',workings:'A local meter',tags:'lunar ribbons'});
 assert.equal(res.status,201);
 const {id}=await res.json();restart();
 const q=(await admin()).projects.find(p=>p.id===id);
 assert.equal(q.state,'pending');
 assert.ok(!(await get()).projects.some(p=>p.id===id));
 assert.equal((await update(q,'published')).status,200);
 restart();
 const {projects}=await get(),p=projects.find(p=>p.id===id);
 assert.equal(p.problem,'Measure a signal');assert.equal(p.workings,'A local meter');
 assert.equal(source(p),'/assets/chapters/1.svg');
 assert.deepEqual(selectProjects(projects,'ribbons lunar',new Set([1]),'title').map(v=>v.id),[id]);
});

test('New uploads are decoded and rewritten before storage',async t=>{
 const {request,admin}=setup(t);
 const res=await request('/api/admin/photo',form({alt:'New'},photo),identity());
 assert.equal(res.status,200);
 const f=(await admin()).photos.at(-1);
 const bytes=Buffer.from(await (await request(f.src)).arrayBuffer());
 assert.ok(!bytes.equals(photo));
 const {default:jpeg}=await import('jpeg-js');
 const a=jpeg.decode(photo),b=jpeg.decode(bytes);
 assert.deepEqual([a.width,a.height],[b.width,b.height]);
 assert.ok(!b.exifBuffer);
});

test('Card and spread use identical destinations, while the card still opens the reader',async t=>{
 globalThis.matchMedia=()=>({matches:false});
 const {card,spread,links}=await import('../public/common.js');
 const {get,request}=setup(t);
 const {projects}=await get();
 for(const [i,p] of projects.entries()){
  const tile=card(p,i+1),page=spread(p,i+1,projects.length);
  assert.ok(tile.includes('data-project="'+p.id+'"'));
  const dest=tile.match(/class="project-link"[^>]+href="([^"]+)"/)?.[1];
  assert.ok(dest,p.id);
  assert.ok(page.includes('href="'+dest+'"'),p.id);
  assert.ok(links(p).includes('href="'+dest+'"'),p.id);
  assert.ok(tile.includes('rel="noopener noreferrer"'));
  if(dest.startsWith('/')){
    const res=await request(dest);assert.equal(res.status,200);
  }else assert.ok(validLink(dest));
 }
});

test('Public email is scoped to the published project and credited builder only',async t=>{
 const {env,get,admin,update}=setup(t);
 globalThis.matchMedia=()=>({matches:false});
 const {card,spread,detail}=await import('../public/common.js');
 const address='builder+yearbook@example.test';
 env.PUBLIC_PROJECT_CONTACTS=JSON.stringify({
   'demo-0':['Studio 0',address],
   'demo-1':['Another builder',address],
   'demo-2':['Studio 2','test@example.test?bcc=x@example.test'],
   missing:['Test',address]
 });
 const projects=(await get()).projects;
 assert.deepEqual(projects.filter(p=>p.contactEmail).map(p=>p.id),['demo-0']);
 const p=projects.find(p=>p.id==='demo-0');
 for(const html of [card(p,1),spread(p,1,projects.length),detail(p)]){
   assert.ok(html.includes('href="mailto:'+address+'"'));
   assert.ok(html.includes('Email Studio 0'));
 }
 assert.ok(!card(p,1,true).includes('mailto:'));
 const entry=(await admin()).projects.find(p=>p.id==='demo-0');
 assert.ok(!Object.hasOwn(entry,'contactEmail'));
 assert.equal((await update(entry,'unpublished')).status,200);
 assert.ok(!JSON.stringify(await get()).includes(address));
 env.PUBLIC_PROJECT_CONTACTS='malformed';
 assert.ok((await get()).projects.length>0);
});

test('Fresh local editions only contain the demo entries and survive a restart',async t=>{
 const {get,restart}=setup(t);
 const first=await get();
 assert.equal(first.projects.length,41);
 assert.ok(first.projects.every(p=>p.id.startsWith('demo-')&&!p.contactEmail));
 restart();
 assert.deepEqual((await get()).projects,first.projects);
});
