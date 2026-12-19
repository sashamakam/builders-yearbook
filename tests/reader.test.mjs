// Event-level tests for the reader. These assertions do not measure browser layout.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {contents,arrange,categories} from '../public/catalogue.js';

const nodes=new Map(),frames=new Map();
let serial=0,focus,scroll=0;
class Element {
 constructor(name){this.name=name;this.style={setProperty(){}};this.dataset={};this.attributes={};this.classList={contains:()=>false};this.controllers={};this.children=[];this.open=false;this.isConnected=true}
 setAttribute(k,v){this.attributes[k]=v}
 removeAttribute(k){delete this.attributes[k]}
 addEventListener(type,fn){(this.controllers[type]??=[]).push(fn)}
 emit(type,e={}){for(const fn of this.controllers[type]||[])fn({preventDefault(){},target:this,...e})}
 dispatchEvent(e){this.emit(e.type,{detail:e.detail})}
 get activeElement(){return focus}
 set innerHTML(s){this.html=s;const article=new Element('page');article.append(new Element('left'),new Element('right'));this.children=[article]}
 get innerHTML(){return this.html}
 get firstElementChild(){return this.children[0]}
 getContext(){return {}}
 remove(){this.isConnected=false}
 append(...els){this.children.push(...els)}
 replaceChildren(...children){this.children=children}
 contains(node){return node===this}
 cloneNode(deep){const copy=new Element(this.name);if(deep)copy.children=this.children.map(child=>child.cloneNode(true));return copy}
 closest(selector){return selector==='button'?this:null}
 matches(){return false}
 hasAttribute(k){return Object.hasOwn(this.attributes,k)}
 focus(){focus=this}
 querySelectorAll(s){return this.children.filter(el=>el.className==='volume-edge')}
 querySelector(s){return find(s)}
 getElementById(s){return find('#'+s)}
 createElement(s){return new Element(s)}
 showModal(){this.open=true}
 close(){this.open=false}
 scrollTo(){}
 scrollIntoView(){}
 getBoundingClientRect(){return {left:80,right:930,top:110,width:850,height:515,bottom:625}}
 animate(){return {cancel(){}}}
}
function find(s){if(!nodes.has(s))nodes.set(s,new Element(s));return nodes.get(s)}
const doc=new Element('document'),motion=new Element('motion'),phone=new Element('phone');
motion.matches=true;phone.matches=false;
Object.assign(globalThis,{
 document:doc,window:new Element('window'),location:{hash:'',pathname:'/'},
 matchMedia:q=>q.includes('reduced-motion')?motion:phone,
 Image:Element,innerHeight:850,innerWidth:1440,scrollY:672,
 getComputedStyle:()=>({transform:'none',width:'200px'}),
 scrollTo:(x,y)=>{scroll=y},requestAnimationFrame(fn){frames.set(++serial,fn);return serial},cancelAnimationFrame(k){frames.delete(k)},
 history:{state:{},pushState(state,_,to){this.state=state;location.hash=to.slice(1)},replaceState(state,_,to){this.pushState(state,_,to)}}
});
const {setupReader}=await import('../public/reader.js');
const order=categories.map((_,i)=>i);
const projects=arrange(runInNewContext(readFileSync('server/projects.js','utf8')+';PROJECTS').map((p,i)=>({...p,chapter:i%8,layout:i%3,palette:i%6,artwork:'/assets/plate.webp',position:i})),order);
const api=setupReader(()=>({projects,settings:{order}}));
const dialog=find('#reader'),sheet=find('#spread'),trigger=find('#cover-button');
let clock=0;
function frame(){clock+=1000/60;for(const [id,fn] of [...frames]){frames.delete(id);fn(clock)}}
function flush(){for(let k=0;k<200&&frames.size;k++)frame()}
test('Open contents, jump directly through all chapters, navigate by keyboard, return to the archive and retain focus',()=>{
 assert.ok(api.open('about',trigger));assert.ok(dialog.open);assert.equal(location.hash,'#book');
 const toc=contents(projects,order);
 for(const c of toc){
   assert.match(sheet.innerHTML,new RegExp('data-go="'+(c.first+1)+'"'));
   const target=new Element('button');target.dataset.go=String(c.first+1);target.setAttribute('data-go',c.first+1);
   dialog.emit('click',{target});
   assert.ok(sheet.innerHTML.includes(projects[c.first].id)||sheet.innerHTML.includes(projects[c.first].name));
   assert.equal(location.hash,'#project/'+projects[c.first].id);
   dialog.emit('keydown',{key:'ArrowRight'});assert.equal(location.hash,'#project/'+projects[c.first+1].id);
   dialog.emit('keydown',{key:'ArrowLeft'});assert.equal(location.hash,'#project/'+projects[c.first].id);
   find('#toc').onclick();assert.equal(location.hash,'#book');
 }
 assert.ok(api.close());assert.equal(scroll,672);assert.equal(focus,trigger);assert.equal(dialog.open,false);
});
test('Original slugs, left and right swipe, Surprise Me, closed links and the colophon',()=>{
 for(const p of projects){
   assert.equal(api.open(p.id,trigger),true);assert.equal(location.hash,'#project/'+p.id);
   const opened=location.hash;api.shuffle();assert.notEqual(location.hash,opened);
   assert.ok(projects.some(q=>location.hash==='#project/'+q.id));
   api.close();
 }
 assert.equal(api.open('missing'),false);
 const desk=find('.desk');api.open(projects[1].id,trigger);
 desk.emit('pointerdown',{clientX:350,clientY:65});desk.emit('pointerup',{clientX:70,clientY:66});
 assert.equal(location.hash,'#project/'+projects[2].id);
 desk.emit('pointerdown',{clientX:70,clientY:65});desk.emit('pointerup',{clientX:280,clientY:65});
 assert.equal(location.hash,'#project/'+projects[1].id);
 dialog.emit('keydown',{key:'End'});assert.match(sheet.innerHTML,/next year/);assert.ok(find('#next').disabled);
 dialog.emit('keydown',{key:'Home'});assert.ok(find('#prev').disabled);api.close();
});
test('Interrupt an opening and rapidly reverse turns without pending frames or an invisible cover',()=>{
 motion.matches=false;api.open('about',trigger);assert.equal(dialog.dataset.state,'opening');
 find('#next').onclick();assert.equal(dialog.dataset.state,'turning');assert.equal(trigger.style.visibility,'');
 find('#next').onclick();find('#prev').onclick();flush();flush();assert.equal(location.hash,'#project/'+projects[0].id);
 assert.equal(dialog.dataset.state,'reading');assert.equal(frames.size,0);
 motion.matches=true;api.close();assert.equal(dialog.open,false);
});

test('Narrow reader opens, reverses direction, returns to contents and releases its animation',()=>{
 phone.matches=true;motion.matches=false;
 try{
  api.open('about',trigger);flush();flush();
  find('#next').onclick();flush();flush();
  assert.equal(location.hash,'#project/'+projects[0].id);
  find('#prev').onclick();flush();flush();
  assert.equal(location.hash,'#book');assert.equal(frames.size,0);
 }finally{
  motion.matches=true;api.close();phone.matches=false;
 }
});


test('A chapter updates history and page numbers only on landing. Closing drops a queued intent',()=>{
 motion.matches=false;
 try{
  api.open('about',trigger);
  const jump=find('#jump');
  jump.value='33';jump.onchange();
  for(let i=0;i<44;i++)frame();
  assert.equal(location.hash,'#book');assert.equal(jump.value,'0');
  assert.equal(dialog.dataset.state,'turning');
  flush();
  assert.equal(location.hash,'#project/'+projects[32].id);
  assert.match(find('#page').textContent,/67–68/);
  find('#toc').onclick();frame();find('#next').onclick();frame();
  api.close();motion.emit('change');flush();
  assert.equal(dialog.open,false);assert.equal(frames.size,0);
 }finally{motion.matches=true;api.close()}
});

test('Both page halves respond across reopen, including clicks during a turn, without a second step on swipe',()=>{
 const desk=find('.desk');
 const target=new Element('page content');
 target.closest=selector=>selector==='.desk'?desk:null;
 const click=(x,start=x)=>{
   desk.emit('pointerdown',{target,clientX:start,clientY:200});
   desk.emit('pointerup',{target,clientX:x,clientY:200});
   dialog.emit('click',{target,detail:1,clientX:x,clientY:200});
 };
 motion.matches=false;
 try{
   for(let i=0;i<2;i++){
     api.open(projects[1].id,trigger);
     click(700);frame();click(710);flush();
     assert.equal(location.hash,'#project/'+projects[3].id);
     click(295);flush();assert.equal(location.hash,'#project/'+projects[2].id);
     click(300,700);flush();assert.equal(location.hash,'#project/'+projects[3].id);
     window.getSelection=()=>'selected text';
     click(290);flush();assert.equal(location.hash,'#project/'+projects[3].id);
     delete window.getSelection;
     api.close();
   }
 }finally{delete window.getSelection;motion.matches=true;api.close()}
});
