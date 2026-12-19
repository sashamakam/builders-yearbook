import {$,$$,reduce} from './common.js';
import {portrait,foil,reflection,cardPose,outline} from './optics.mjs';

const clip='polygon('+outline.map(([x,y])=>x/4.9+'% '+y/7.62+'%').join(',')+')';
// A metallic facet at every edge, including the notch and the number tab.
// Faces extend away from the viewer, from the bezel down to the backplate.
function edgeFacets(){
 return outline.map(([x,y],n)=>{
   const [u,v]=outline[(n+1)%outline.length],r=Math.atan2(v-y,u-x);
   return `<span aria-hidden="true" class="facet" style="left:${x/4.9}%;top:${y/7.62}%;width:${Math.hypot(u-x,v-y)/4.9}cqw;transform:translateZ(1.5cqw) rotateZ(${r}rad) rotateX(-90deg)"></span>`
 }).join('')
}
function collector(el,i){
 const original=$('img',el),name=$('figcaption',el);
 const body=document.createElement('div');body.className='collector';body.style.setProperty('--hull',clip);
 body.innerHTML=`<div class="alloy-back"></div>${edgeFacets()}${portrait(i,original.getAttribute('src'))}
 <div class="glass"></div>${foil(i,cardPose(0,i))}<span aria-hidden="true" class="engraved">${el.dataset.number}</span>`;
 body.append(name);el.replaceChildren(body);
 const highlight=$('#alloy'+i+'-beam',body);
 const aim={x:0,y:0,weight:0},pointer={...aim};
 function move(event){
   if(reduce.matches)return;
   const b=el.getBoundingClientRect(),norm=v=>Math.min(1,Math.max(-1,2*v-1));
   aim.x=norm((event.clientX-b.left)/b.width);aim.y=norm((event.clientY-b.top)/b.height);
   aim.weight=event.pointerType==='touch'?.7:.91
 }
 function release(){aim.weight=0}
 for(const key of ['pointerenter','pointermove','pointerdown'])el.addEventListener(key,move,{passive:true});
 for(const key of ['pointercancel','pointerleave','lostpointercapture'])el.addEventListener(key,release);
 el.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')release()});
 function draw(t,dt){
   for(const key in aim)pointer[key]+=(aim[key]-pointer[key])*(1-Math.exp(-dt*(aim.weight?8.4:4.3)));
   const {yaw,pitch,roll,distance,beam,rim}=cardPose(t,i,pointer,reduce.matches);
   body.style.transform=`translateZ(${distance}px) rotateY(${yaw}deg) rotateX(${pitch}deg) rotateZ(${roll}deg)`;
   body.style.setProperty('--rim',rim.toFixed(3));
   body.style.setProperty('--glint',(beam/4.9).toFixed(2)+'%');
   body.style.setProperty('--incidence',(9+pitch*1.9)+'deg');
   body.style.setProperty('--side',yaw>0?'100%':'0%');
   if(highlight)highlight.setAttribute('gradientTransform',reflection(beam,pitch));
 }
 draw(0,0);
 return {draw,release}
}
const cards=new Map(),active=new Set();
let raf=0,clock=0,stamp=0;
function animate(now){
 const dt=Math.min(.055,(now-stamp)/1000);stamp=now;clock+=dt;
 for(const el of active)cards.get(el).draw(clock,dt);
 raf=requestAnimationFrame(animate)
}
function sync(){
 cancelAnimationFrame(raf);
 if(!active.size||reduce.matches||document.hidden||$('dialog[open]')){
   for(const item of cards.values()){item.release();if(reduce.matches)item.draw(0,0)}
   return
 }
 stamp=performance.now();raf=requestAnimationFrame(animate)
}
const elements=$$('.titanium');
const observe=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
   if(isIntersecting){
     if(!cards.has(target))cards.set(target,collector(target,elements.indexOf(target)));
     active.add(target)
   }else{cards.get(target)?.release();active.delete(target)}
 }
 sync()
},{rootMargin:'120px 0px'});
for(const el of elements)observe.observe(el);
document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync);
for(const d of $$('dialog'))d.addEventListener('toggle',sync);
