import {wheelPixels,wheelIntent} from './gestures.mjs';
import {$,$$,esc as escapeHTML,reduce as reducedMotion,icon,swipe} from './common.js';
// Sattolo's shuffle moves every photo out of its catalogue slot. Both
// viewers share this copy for the page lifetime, leaving admin order intact.
export function shuffledPhotos(photos){
 const order=photos.slice();
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(Math.random()*i);
  [order[i],order[j]]=[order[j],order[i]];
 }
 return order;
}
export function memories(photos){
 const WORKSHOP_PHOTOS=shuffledPhotos(photos);
 $('#frames').textContent=WORKSHOP_PHOTOS.length+' images';
 if(!WORKSHOP_PHOTOS.length){$('#gatherings').hidden=true;return}
// All gallery inputs share a continuous position and a frame-rate independent spring.
let galleryIndex=0,galleryPosition=0,galleryTarget=0,galleryVelocity=0,galleryFrame=0,galleryLast=0;
let galleryDrag=null,galleryDragged=false;
let photoCards=[];
const galleryWheel=wheelIntent({repeat:true});
let galleryTouch=null,galleryAnnounced=-1,wheelOrigin=null;
const photoViewer=$('#photo-viewer'),photoCount=WORKSHOP_PHOTOS.length;
const wrapPhoto=n=>((n%photoCount)+photoCount)%photoCount;
function paintGallery(){
 const narrow=innerWidth<761;
 photoCards.forEach((b,i)=>{
  let offset=wrapPhoto(i-galleryPosition);if(offset>photoCount/2)offset-=photoCount;
  const d=Math.abs(offset),direction=Math.sign(offset),visibility=d<3.9;
  if(!visibility && b.style.pointerEvents==='none')return;
  const x=direction*((narrow?168:290)*Math.min(d,1)+Math.max(0,d-1)*(narrow?77:130));
  const z=118*Math.max(0,1-d)-Math.pow(d,.85)*(narrow?110:132);
  const angle=-direction*49*Math.tanh(d*1.5);
  b.style.transform=`translateX(calc(-50% + ${x.toFixed(3)}px)) translateZ(${z.toFixed(3)}px) rotateY(${angle.toFixed(3)}deg)`;
  b.style.opacity=String(d>3.8?0:Math.max(0,1-d*.235));
  b.style.setProperty('--photo-shade',String(Math.min(.56,d*.17)));
  b.style.zIndex=String(30-Math.round(d*5));b.style.pointerEvents=visibility?'auto':'none';
  b.setAttribute('aria-hidden',String(!visibility && i!==galleryIndex));
  if(visibility){const img=$('img',b);if(img.dataset.src){img.src=img.dataset.src;delete img.dataset.src}}
 });
}
function announceGallery(){
 galleryIndex=wrapPhoto(Math.round(galleryTarget));
 if(galleryAnnounced===galleryIndex)return;
 galleryAnnounced=galleryIndex;
 const focusWasOnPhoto=photoCards.includes(document.activeElement);
 photoCards.forEach((card,i)=>{
  const selected=i===galleryIndex;
  card.setAttribute('aria-current',String(selected));
  card.tabIndex=selected?0:-1;
  card.setAttribute('aria-label',`${selected?'Enlarge':'Show'} photograph ${i+1}: ${WORKSHOP_PHOTOS[i].alt}`);
 });
 if(focusWasOnPhoto)photoCards[galleryIndex].focus({preventScroll:true});
 $('#gallery-position').textContent=`${String(galleryIndex+1).padStart(2,'0')} / ${photoCount}`;
}
function springGallery(now){
 galleryFrame=0;const dt=Math.min((now-galleryLast)/1000,.05);galleryLast=now;
 const omega=20,offset=galleryPosition-galleryTarget,decay=Math.exp(-omega*dt),travel=(galleryVelocity+omega*offset)*dt;
 galleryPosition=galleryTarget+(offset+travel)*decay;galleryVelocity=(galleryVelocity-omega*travel)*decay;paintGallery();
 if(Math.abs(galleryTarget-galleryPosition)>.0005||Math.abs(galleryVelocity)>.005)galleryFrame=requestAnimationFrame(springGallery);
 else{galleryPosition=galleryTarget;galleryVelocity=0;paintGallery()}
}
function settleGallery(target){
 galleryTarget=target;announceGallery();
 if(reducedMotion.matches||document.hidden){if(galleryFrame)cancelAnimationFrame(galleryFrame);galleryFrame=0;galleryPosition=target;galleryVelocity=0;paintGallery();return}
 if(!galleryFrame){galleryLast=performance.now();galleryFrame=requestAnimationFrame(springGallery)}
}
function stopGalleryWheel(){galleryWheel.reset();wheelOrigin=null}
function rebaseGallery(){
 const cycle=Math.floor(galleryTarget/photoCount)*photoCount;
 galleryTarget-=cycle;galleryPosition-=cycle;
}
function moveGallery(delta){stopGalleryWheel();settleGallery(Math.round(galleryTarget)+delta)}
// Only the visible photo owns a gesture. object-fit: contain leaves margins
// inside the card, especially on portrait images in the desktop layout.
function onPhoto(target,x,y){
 const card=target.closest('.photo-card');
 if(!card||card!==photoCards[galleryIndex])return false;
 const img=$('img',card),r=img.getBoundingClientRect();
 if(!img.naturalWidth||!img.naturalHeight)return false;
 const scale=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
 return Math.abs(x-r.left-r.width/2)<=img.naturalWidth*scale/2 &&
        Math.abs(y-r.top-r.height/2)<=img.naturalHeight*scale/2;
}
function enableGalleryScroll(deck){
 const clampPhoto=n=>Math.max(0,Math.min(photoCount-1,n));
 deck.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey||galleryDrag||galleryTouch||!e.cancelable||$('dialog[open]'))return;
   // The outgoing photo moves away under a stationary trackpad pointer.
   // Keep the original hit for that burst only, including its momentum.
   const now=performance.now();
   const continuing=wheelOrigin&&now-wheelOrigin.last<155&&
     Math.hypot(e.clientX-wheelOrigin.x,e.clientY-wheelOrigin.y)<4;
   if(!continuing&&!onPhoto(e.target,e.clientX,e.clientY)){stopGalleryWheel();return}
   const {delta}=wheelPixels(e,innerHeight);
   if(!delta)return;
   rebaseGallery();
   const dir=Math.sign(delta);
   // Do not claim events at an outward edge, including a continuing swipe.
   if(clampPhoto(galleryTarget+dir)===galleryTarget){stopGalleryWheel();return}
   e.preventDefault();
   if(!continuing)wheelOrigin={x:e.clientX,y:e.clientY};
   wheelOrigin.last=now;
   const step=galleryWheel.push(delta,now);
   if(step)settleGallery(clampPhoto(Math.round(galleryTarget)+step));
 },{passive:false});
 // Touch uses the dominant swipe axis: up/left advances, down/right returns.
 // A gesture starting at an end is left to the browser's normal page scrolling.
 deck.addEventListener('touchstart',e=>{
  if(e.touches.length!==1)return;
  const t=e.touches[0];
  galleryDragged=false;
  if(!onPhoto(e.target,t.clientX,t.clientY))return;
  stopGalleryWheel();rebaseGallery();
  galleryTouch={x:t.clientX,y:t.clientY,start:galleryTarget,last:galleryTarget,time:performance.now(),speed:0,axis:null,native:false};
 },{passive:true});
 deck.addEventListener('touchmove',e=>{
  const d=galleryTouch;if(!d||d.native)return;
  if(e.touches.length!==1){d.native=true;settleGallery(Math.round(galleryTarget));return}
  const t=e.touches[0],dx=d.x-t.clientX,dy=d.y-t.clientY;
  if(!d.axis){if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y'}
  const movement=(d.axis==='x'?dx:dy)/(innerWidth<761?165:255);
  const target=clampPhoto(d.start+Math.max(-1,Math.min(1,movement)));
  if(!galleryDragged&&Math.abs(target-d.start)<.00001){d.native=true;return}
  if(!e.cancelable){d.native=true;settleGallery(Math.round(galleryTarget));return}
  e.preventDefault();galleryDragged=true;
  if(galleryFrame)cancelAnimationFrame(galleryFrame);galleryFrame=0;
  const now=performance.now();d.speed=(target-d.last)/Math.max(12,now-d.time);d.last=target;d.time=now;
  galleryTarget=target;galleryVelocity=0;announceGallery();
  if(!reducedMotion.matches){galleryPosition=target;paintGallery()}
 },{passive:false});
 function endTouch(e){
  const d=galleryTouch;galleryTouch=null;if(!d||d.native)return;
  const momentum=e.type==='touchend'&&performance.now()-d.time<90?Math.max(-.45,Math.min(.45,d.speed*160)):0;
  const distance=galleryTarget-d.start;
  const step=Math.abs(distance)>.22 ? Math.sign(distance) : Math.round(distance+momentum);
  settleGallery(clampPhoto(d.start+(e.type==='touchend'?step:0)));
 }
 deck.addEventListener('touchend',endTouch);deck.addEventListener('touchcancel',endTouch);
}
function renderGallery(){
 $('#gathering-panel').innerHTML=`<div class="coverflow" role="region" aria-roledescription="carousel" aria-label="Memories from workshops and studio sessions"><div class="photo-deck">${WORKSHOP_PHOTOS.map((p,i)=>`<button class="photo-card" data-photo="${i}"><img ${i<4?`src="${p.src}"`:`data-src="${p.src}"`} alt="${escapeHTML(p.alt)}" loading="lazy" draggable="false" decoding="async"><span class="photo-number" aria-hidden="true">${String(i+1).padStart(2,'0')}</span></button>`).join('')}</div></div><div class="gallery-controls"><button class="round-button" id="gallery-prev" aria-label="Previous photograph in gallery">←</button><span id="gallery-position" class="gallery-position" aria-live="polite"></span><button class="round-button" id="gallery-next" aria-label="Next photograph in gallery">→</button></div><p class="gallery-hint">Select a photograph to enlarge</p>`;
 photoCards=$$('.photo-card', $('#gathering-panel'));
 announceGallery();paintGallery();
 $('#gallery-prev').addEventListener('click',()=>moveGallery(-1));$('#gallery-next').addEventListener('click',()=>moveGallery(1));
 const deck=$('.coverflow');
 enableGalleryScroll(deck);
 deck.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.pointerType==='touch')return;
  galleryDragged=false;
  if(!onPhoto(e.target,e.clientX,e.clientY))return;
  stopGalleryWheel();
  if(galleryFrame)cancelAnimationFrame(galleryFrame);galleryFrame=0;
  galleryDrag={x:e.clientX,y:e.clientY,position:galleryPosition,lastX:e.clientX,lastTime:performance.now(),speed:0,horizontal:false};
 });
 deck.addEventListener('pointermove',e=>{
  if(!galleryDrag)return;const dx=e.clientX-galleryDrag.x,dy=e.clientY-galleryDrag.y;
  if(!galleryDrag.horizontal&&Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)*1.3){galleryDrag.horizontal=true;deck.setPointerCapture(e.pointerId)}
  if(!galleryDrag.horizontal)return;
  galleryDragged=true;const now=performance.now(),step=innerWidth<761?195:310;
  galleryDrag.speed=(e.clientX-galleryDrag.lastX)/Math.max(12,now-galleryDrag.lastTime);
  galleryDrag.lastX=e.clientX;galleryDrag.lastTime=now;
  galleryPosition=galleryDrag.position-dx/step;galleryVelocity=0;paintGallery();
 });
 function endDrag(e){
  if(!galleryDrag)return;const d=galleryDrag;galleryDrag=null;
  if(d.horizontal){const momentum=performance.now()-d.lastTime<90?Math.max(-.5,Math.min(.5,-d.speed*.2)):0;settleGallery(Math.round(galleryPosition+momentum));if(deck.hasPointerCapture(e.pointerId))deck.releasePointerCapture(e.pointerId)}
  else settleGallery(Math.round(galleryTarget));
 }
 deck.addEventListener('pointerup',endDrag);deck.addEventListener('pointercancel',endDrag);
 deck.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();moveGallery(e.key==='ArrowRight'?1:-1)}if(e.key==='Home'||e.key==='End'){e.preventDefault();stopGalleryWheel();rebaseGallery();settleGallery(e.key==='Home'?0:photoCount-1)}});
 deck.addEventListener('click',e=>{if(galleryDragged && e.detail){galleryDragged=false;return}galleryDragged=false;const b=e.target.closest('[data-photo]');if(!b)return;stopGalleryWheel();const i=Number(b.dataset.photo);if(i===galleryIndex)openPhoto(i);else{let offset=wrapPhoto(i-galleryTarget);if(offset>photoCount/2)offset-=photoCount;settleGallery(galleryTarget+offset)}});
}
function renderPhoto(){const p=WORKSHOP_PHOTOS[galleryIndex];$('#full-photo').src=p.src;$('#full-photo').alt=p.alt;$('#photo-count').textContent=`Memories · ${galleryIndex+1} / ${photoCount}`}
function openPhoto(i){stopGalleryWheel();settleGallery(Math.round(galleryTarget));galleryIndex=i;renderPhoto();photoViewer.showModal();document.body.classList.add('reading');$('#close-photo').focus()}
function closePhoto(){photoViewer.close();document.body.classList.remove('reading');photoCards[galleryIndex].focus({preventScroll:true})}
function stepPhoto(d){moveGallery(d);renderPhoto()}
$('#close-photo').addEventListener('click',closePhoto);$('#photo-prev').addEventListener('click',()=>stepPhoto(-1));$('#photo-next').addEventListener('click',()=>stepPhoto(1));
photoViewer.addEventListener('cancel',e=>{e.preventDefault();closePhoto()});photoViewer.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();stepPhoto(-1)}if(e.key==='ArrowRight'){e.preventDefault();stepPhoto(1)}});
renderGallery();


window.addEventListener('resize', paintGallery);
function restGallery(){
 stopGalleryWheel();galleryTouch=null;galleryTarget=Math.round(galleryTarget);
 if(galleryFrame)cancelAnimationFrame(galleryFrame);
 galleryFrame=0;galleryPosition=galleryTarget;galleryVelocity=0;announceGallery();paintGallery();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)restGallery()});
reducedMotion.addEventListener('change',restGallery);


 $('#gallery-prev').innerHTML=icon('left');$('#gallery-next').innerHTML=icon('right');
 swipe(photoViewer,stepPhoto);
}
