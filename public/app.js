import './cards.js';
import './sky.js';
import {$,$$,card,esc,icon,request,glyphs,allowedStorage,reduce} from './common.js';
import {categories,contents,selectProjects,whenOpen} from './catalogue.js';
import {memories} from './memory.js';
import {setupReader} from './reader.js';
glyphs();
const button=$('#menu'),mast=$('.mast'),search=$('#search'),chapter=$('#chapters'),list=$('#projects'),sort=$('#sort');
function menu(open){if(mast.classList.contains('expanded')===open)return;mast.classList.toggle('expanded',open);button.setAttribute('aria-expanded',open);button.innerHTML=icon(open?'close':'menu')}
button.onclick=()=>menu(!mast.classList.contains('expanded'));
document.addEventListener('click',e=>{
 if(!e.target.closest('#menu'))menu(false);
 if(!chapter.contains(e.target))chapter.open=false;
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(chapter.open){chapter.open=false;$('summary',chapter).focus()}if(mast.classList.contains('expanded')){menu(false);button.focus()}}});
mast.addEventListener('focusout',e=>{if(!mast.contains(e.relatedTarget))menu(false)});
const sections=$$('main>section');
function navigation(){
 mast.classList.toggle('scrolled',scrollY>14);
 const here=sections.filter(s=>!s.hidden&&s.getBoundingClientRect().top<innerHeight*.38).at(-1);
 const id=scrollY+innerHeight>=document.documentElement.scrollHeight-3?'about-us':here?.id==='home'?'book':here?.id;
 for(const a of $$('nav a'))if(a.hash==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
}
window.addEventListener('scroll',navigation,{passive:true});window.addEventListener('resize',navigation);
let view='grid';try{if(allowedStorage()?.getItem('yb-view')==='list')view='list'}catch{}
const selected=new Set();
let data,reader;let orderIndex=new Map();
// When the invitation occupies the last row alone, match the preceding
// card even if its text wraps differently after resize or font loading.
const cardSize=new ResizeObserver(entries=>{
 for(const {target} of entries){
   const invite=target.nextElementSibling;
   if(!invite||!target.isConnected)continue;
   const ownRow=target.offsetTop!==invite.offsetTop;
   invite.style.setProperty('--invitation-height',(ownRow?target.offsetHeight:0)+'px');
 }
});
function archive(){
 cardSize.disconnect();
 const shown=selectProjects(data.projects,search.value,selected,sort.value);
 list.className='grid '+view;
 list.innerHTML=shown.map(p=>card(p,orderIndex.get(p.id))).join('')||'<div class="empty"><h3>No projects found</h3><p>Try another search or clear your chapter filters.</p><button class="btn" style="margin:auto" data-reset>See all projects</button></div>';
 if(shown.length||!data.projects.length){
   list.insertAdjacentHTML('beforeend','<button class="add-project" data-studio>'+icon('plus')+'<span>Add Your Project</span><small></small></button>');
   const last=$('.add-project',list).previousElementSibling;
   if(last&&view==='grid')cardSize.observe(last);
   contribution();
 }
 $('#reset').hidden=!search.value&&!selected.size;
 $('#filter-label').textContent=selected.size?'Chapters ('+selected.size+')':'Chapters';
 $('#found').textContent=shown.length+(shown.length===1?' project':' projects')+(shown.length!==data.projects.length?' of '+data.projects.length:'');
 $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 $$('[data-random]').forEach(b=>b.disabled=!data.projects.length);
}
function contribution(){
 const invite=$('.add-project',list);
 if(!invite)return;
 const {deadline}=data.settings,closed=!whenOpen(data.settings);
 invite.disabled=closed;
 $('small',invite).textContent=closed?'Submissions are closed':deadline?'Submit by '+new Date(deadline).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'';
}
function reset(){selected.clear();$$('#checks input').forEach(c=>c.checked=false);search.value='';archive();search.focus()}
function populate(){
 orderIndex=new Map(data.projects.map((p,i)=>[p.id,i+1]));
 const options=contents(data.projects,data.settings.order);
 $('#checks').innerHTML=options.map(c=>`<label><input type="checkbox" value="${c.chapter}" ${selected.has(c.chapter)?'checked':''}>${esc(categories[c.chapter])} (${c.count})</label>`).join('')+'<button class="btn" data-done>Done</button>';

 archive();navigation();
}
function section(hash,instant=false){
 let id=({'#contribute':'archive','#memories':'gatherings','#co-leads':'about-us','#exhibition':'yearbook','#home':'yearbook'})[hash]||hash.slice(1)||'yearbook';
 document.getElementById(id)?.scrollIntoView({behavior:instant||reduce.matches?'instant':'smooth',block:'start'});
}
async function studio(token=''){
 const modal=$('#studio');if(modal.open)return;
 modal.innerHTML='<p class="loading">Opening Yearbook Studio…</p>';modal.showModal();
 try{const {openStudio}=await import('./studio.js');await openStudio(modal,data.settings,token)}
 catch(e){modal.innerHTML=`<div class="panel"><button class="btn" data-close>Close</button><p>${esc(e.message)}</p></div>`}
}
async function start(){
 try{data=await request('/api/catalogue')}catch{
  $('#found').innerHTML='Could not load the yearbook. <button class="link" id="retry">Try again</button>';$('#retry').onclick=start;$('.toast').hidden=true;if(queued)section('#archive');return;
 }
 $('.toast').hidden=true;populate();memories(data.photos);
 reader=setupReader(()=>data);
 let pending=queued;queued=null;
 if(pending)pending();else route();
}
function route(){
 const hash=location.hash;
 if(hash.startsWith('#status/')){studio(hash.slice(8));return}
 if(hash==='#book'||hash.startsWith('#project/')||location.pathname.startsWith('/project/')){
  const key=hash==='#book'?'about':hash.startsWith('#project/')?hash.slice(9):location.pathname.slice(9);
  if(reader.open(key,null,false))return;
  history.replaceState(null,'','/#archive');section('#archive',true);$('#found').textContent='This page is no longer published.';return;
 }
 const wasOpen=reader.close();
 if($('#studio').open)$('#studio').close();
 if(!wasOpen&&hash)section(hash,true);
 else if(!wasOpen&&!hash)scrollTo(0,0);
}
history.scrollRestoration='manual';
let queued;
function ready(fn){
 if(reader){fn();return}
 queued=fn;
 const toast=$('.toast');toast.hidden=false;
 toast.textContent='Opening the yearbook…';
 if($('#retry')){toast.hidden=true;section('#archive');$('#retry').focus()}
}
addEventListener('popstate',()=>ready(route));
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a');if(!el||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 if(el.matches('[data-read],a[href="#book"]')){e.preventDefault();ready(()=>reader.open('about',el))}
 else if(el.matches('[data-studio]'))ready(()=>studio());
 else if(el.matches('[data-close]')){el.closest('dialog')?.close();if(el.matches('a[href^="#"]')){e.preventDefault();history.replaceState(null,'','/'+el.hash);section(el.hash)}}
 else if(el.matches('[data-project]')){e.preventDefault();ready(()=>reader.open(el.dataset.project,el))}
 else if(el.matches('[data-random]'))ready(()=>reader.shuffle(el));
 else if(el.matches('[data-view]')){view=el.dataset.view;try{allowedStorage()?.setItem('yb-view',view)}catch{}ready(archive)}
 else if(el.matches('#reset,[data-reset]'))reset();
 else if(el.matches('[data-done]')){chapter.open=false;$('summary',chapter).focus()}
 else if(el.matches('a[href^="#"]')){
  e.preventDefault();if(location.hash!==el.hash)history.pushState(null,'','/'+el.hash);section(el.hash);
  if(el.classList.contains('skip-memories'))$('#letter-heading').focus({preventScroll:true});
  if(el.classList.contains('skip'))search.focus({preventScroll:true});
 }
});
search.oninput=sort.onchange=()=>ready(archive);
chapter.onchange=e=>{const c=+e.target.value;if(e.target.checked)selected.add(c);else selected.delete(c);archive()};
let refreshing=false;
async function sync(){
 if(refreshing||!reader||document.hidden||$('dialog[open]'))return;
 contribution();refreshing=true;
 try{
  const latest=await request('/api/catalogue');
  if(JSON.stringify(latest.projects)!==JSON.stringify(data.projects)||JSON.stringify(latest.settings)!==JSON.stringify(data.settings)){
    if(!$('dialog[open]')){data=latest;populate()}
  }
 }catch{}finally{refreshing=false}
}
document.addEventListener('visibilitychange',sync);setInterval(sync,60000);
start();
