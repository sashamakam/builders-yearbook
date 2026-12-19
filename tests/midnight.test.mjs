import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {cardPose,foil,portrait} from '../public/optics.mjs';
import {sheetGeometry,progressAt} from '../public/paper-motion.mjs';


test('The cover opens directly, has all five nav actions and excludes the old hand layer',()=>{
 const html=read('dist/server/index.js','utf8'),shell=read('server/index.html','utf8');
 assert.ok(html.includes('The Builders’ Yearbook'));
 const top=shell.split('</header>')[0];
 for(const name of ['Yearbook','Explore Projects','Memories','Meet the Co-Leads','Add Your Page'])assert.ok(top.includes(name));
 assert.match(shell,/id="cover-button"[^>]+data-read/);
 assert.doesNotMatch(shell,/<canvas class="(?:lily|jelly)|wireframe-hand|id="(?:film|contribute|deadline)"/);
 assert.match(shell,/class="identity"[^>]+>.*OpenAI Student Collective<small>MIT Manipal<\/small>/);
 for(const path of ['assets/wireframe-hand.mp4','assets/wireframe-hand.webp','tide.mjs','reader-hand.js','reader-hand.css','hand-anatomy.mjs']){
   assert.equal(existsSync('dist/client/'+path),false);
   assert.ok(!html.includes(path));
 }
 for(const [,asset] of shell.matchAll(/(?:href|src)="(\/[^"#]+)"/g))assert.ok(existsSync('dist/client'+asset),asset);
});
test('Both original portraits sit beneath individual metallic frames and the highlight reverses twice per cycle',()=>{
 for(const i of [0,1]){
  const time=2.61+i*.93,at=t=>cardPose(time+t,i);
  const face=portrait(i,'photo.webp'),metal=foil(i,at(0));
  assert.match(face,/<image href="photo.webp" width="960" height="1280"/);
  assert.ok(metal.includes('alloy'+i+'-beam'));assert.ok(!metal.includes('<image'));
  assert.ok(at(-1.5).beam<0&&at(1.5).beam>490&&at(4.5).beam<0);
  assert.ok(at(1.5).rim>at(0).rim);
  for(let j=0;j<=360;j++){
    const p=at(j/60),loop=at(6+j/60);
    assert.ok(Math.abs(p.yaw)<=11.71&&Math.abs(p.pitch)<1.8);
    assert.ok(Math.abs(loop.beam-p.beam)<1e-8);
    assert.ok(Math.abs(at(j/60+.016).yaw-p.yaw)<.25);
  }
  const touch={weight:1,x:1,y:.5};
  assert.equal(cardPose(0,i,touch).yaw,-12);
  assert.deepEqual(cardPose(5,i,touch,true),cardPose(0,i,undefined,true));
  assert.equal(cardPose(0,i,undefined,true).yaw,0);
 }
});
test('Turning sheets join at each edge, retain their length and settle flat at seven representative scales',()=>{
 for(const width of [1440,1280,1024,768,430,390,375]){
  for(const backwards of [true,false])for(let frame=0;frame<=60;frame++){
   const p=progressAt(frame/60);
   assert.ok(p>=0&&p<=1);
   const g=sheetGeometry(backwards?1-p:p,width,width<768?12:24);
   let x=0,z=0,total=0;
   for(const s of g){
     assert.ok(Math.abs(s.x-x)<1e-7&&Math.abs(s.z-z)<1e-7);
     assert.ok(s.z>=-1e-8&&s.light>.55&&s.light<1.3);
     x+=Math.cos(s.angle)*s.width;z+=Math.sin(s.angle)*s.width;total+=s.width;
   }
   assert.ok(Math.abs(total-width)<1e-7);
   if(!frame||frame===60)assert.ok(z<1e-7&&Math.abs(Math.abs(x)-width)<1e-7);
   if(frame===28)assert.ok(z>width*.6&&g.at(-1).angle-g[0].angle>.75);
  }
 }
});
test('Studio chooses colour from art, fits long copy and safely encodes the new optional fields',async()=>{
 globalThis.matchMedia=()=>({matches:false});
 const {fields,suggestion}=await import('../public/studio.js');
 const p={name:'Brief',chapter:3,problem:'<test>',tags:'"hello"',workings:'Tool'};
 const markup=fields(p);assert.ok(!markup.includes('<test>')&&markup.includes('&#60;test&#62;'));
 for(const k of ['tags','problem','workings'])assert.ok(markup.includes('name="'+k+'"'));
 assert.deepEqual(suggestion(p,[0,230,230,255],.8),{palette:3,layout:2});
 assert.deepEqual(suggestion({...p,description:'a'.repeat(360)},[245,140,30,255],1.5),{palette:5,layout:1});
 assert.deepEqual(suggestion(p),{layout:0,palette:3});
});
test('All four isolated 48-pose atlases match the original animation archive',()=>{
 const css=read('public/cover-life.css','utf8');
 for(const [name,hash] of Object.entries({
   'perched-moth':'c3b0d7aba261a02404','prism-moth':'5878f3a60c30bf82f7',
   'scan-bloom':'1907bf43369da28e41','filament-medusa':'5809d4b1b5b778a5de'
 })){
   const bytes=read('dist/client/assets/'+name+'.webp');
   assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,hash.length),hash,name);
   assert.ok(css.includes('assets/'+name+'.webp'));
 }
 assert.match(css,/background-size: 800% 600%/);
});
