import {$,$$,esc,icon,reduce,swipe,spread,links,detail,pad,options} from './common.js';
import {categories,contents,surprise} from './catalogue.js';
import {animateSheets} from './sheets.js';
import {wheelIntent,wheelPixels,canScroll} from './gestures.mjs';

function introduction(projects,order) {
 const toc=contents(projects,order);
 return `<article class="sheet intro">
 <div class="welcome first-page"><div class="imprint"><img src="/mark.svg" width="30" alt=""><span>OpenAI Student Collective<br><small>MIT Manipal · 2026 Edition</small></span></div>
 <h2>Welcome to<br>The Builders’ <em>Yearbook</em></h2>
 <div class="preface"><p>The OpenAI Student Collective at MIT Manipal is a community of students exploring what they can create with AI.</p>
 <p>Through workshops, studio sessions and independent projects, we bring together people who are curious, creative and excited to build.</p>
 <p>This yearbook brings together the projects built by our community throughout the year, celebrating the ideas, experiments and people behind them.</p>
 <p>And the yearbook is still growing. If you’ve been working on something, you can add your own page too.</p></div>
 <button class="link inside-link" data-studio>Add Your Page ${icon('out')}</button></div>
 <div class="chapters"><h2>Contents</h2><div class="chapter-line key"><span>Chapter</span><span>Projects</span><span>Page</span></div>
 ${toc.map(c=>`<button data-go="${c.first+1}" class="chapter-line"><span><b>${pad(c.number)}</b>${esc(categories[c.chapter])}</span><span>${pad(c.count)}</span><span>${pad(c.page)}</span></button>`).join('')}</div>
 </article>`;
}
function closing(){
 return `<article class="sheet intro"><div class="welcome"><span class="kicker">OpenAI Student Collective</span><h2>Until<br><em>next year.</em></h2><p>The next page is still unwritten.</p></div><div class="chapters end"><h2>About this yearbook</h2><p>This yearbook brings together projects built in our workshops and studio sessions, ideas inspired by them, and independent experiments with the ChatGPT Plus subscriptions students received.</p><p>From the Build Hub and the campus showcase, these projects capture what the OpenAI Student Collective at MIT Manipal has been building.</p><span class="kicker">MIT Manipal · 2026</span></div></article>`;
}
export function setupReader(get){
 const reader=$('#reader'),desk=$('.desk'),pages=$('#spread'),jump=$('#jump'),notes=$('#notes-dialog');
 const phone=matchMedia('(max-width:760px), (max-aspect-ratio:4/5)');
 let n=0,trigger,returnY=0,previous='',fromBook=false,stop=()=>{},backing=false;
 const projects=()=>get().projects;
 const key=i=>!i?'about':projects()[i-1]?.id||'end';
 const href=i=>i===0?'/#book':'/#project/'+key(i);
 const last=()=>projects().length+1;
 const wheel=wheelIntent();
 let active=null,queued=null;
 const render=i=>!i?introduction(projects(),get().settings.order):i===last()?closing():spread(projects()[i-1],i,projects().length,phone.matches);
 const actions=p=>p?`<button class="btn" data-notes>Behind the Build</button><button class="btn" data-share>${icon('share')} Share</button>${links(p,true)}`:'';
 function chapters(){
   const chapter=$('.chapters',pages);
   if(!chapter)return;
   if(phone.matches)desk.scrollTop=chapter.offsetTop;
   else chapter.scrollTop=0;
   $('button',chapter)?.focus({preventScroll:true});
 }
 function commit(i,record,contents=false){
   const hadFocus=pages.contains(document.activeElement);
   n=i;
   const p=projects()[i-1];
   pages.innerHTML=render(i);
   desk.scrollTop=0;
  $('#actions').innerHTML=actions(p);
  $('#actions').hidden=!p;
  $('#prev').disabled=!i;$('#next').disabled=i===last();
  $('#page').textContent=(!i?'Contents':p?'Project '+pad(i)+' of '+projects().length:'Colophon')+' · pp. '+(2*i+1)+'–'+(2*i+2);
  jump.value=String(i);
  reader.setAttribute('aria-label',p?p.name+' by '+p.builder:!i?'Yearbook contents':'Colophon');
  if(hadFocus)pages.focus({preventScroll:true});
  if(record)history.replaceState(history.state,'',href(i));
  if(contents)chapters();
 }
 function settleTurn(){
   if(!active)return;
   const landing=active,next=queued;
   active=null;queued=null;
   landing.cancel();
   reader.dataset.state='reading';
   reader.removeAttribute('aria-busy');
   commit(landing.to,true,landing.contents);
   if(next)turn(next.to,next.contents);
 }
 function cancelTurn(){
   active?.cancel();
   active=null;queued=null;
   reader.removeAttribute('aria-busy');
   reader.dataset.state='reading';
 }
 function turn(i,contents=false){
   if(backing||!reader.open||!Number.isInteger(i)||i<0||i>last())return;
   if(active){
     // Buffer one destination. Reverse input can retract a pending step,
     // but the sheet already in flight is never torn out of the scene.
     queued=i===active.to?null:{to:i,contents};
     if(i===active.to)active.contents=active.contents||contents;
     return;
   }
   stop();
   if(i===n){if(contents)chapters();return}
   if(reduce.matches){commit(i,true,contents);return}
   reader.dataset.state='turning';
   reader.setAttribute('aria-busy','true');
   active={to:i,contents,cancel:()=>{}};
   active.cancel=animateSheets({reader,pages,desk,from:n,to:i,render,single:phone.matches,
     controls:phone.matches?actions(projects()[i-1]):'',contents,onLand:settleTurn});
 }
 function advance(d){
   if(active&&queued?.to===active.to-d){queued=null;return}
   turn((active?.to??n)+d);
 }
 function opening(reverse=false){
   const source=$('#cover-origin'),first=source.getBoundingClientRect();
   if(reduce.matches||!source.animate||first.bottom<0||first.top>=innerHeight||!fromBook)return false;
   const rect=pages.getBoundingClientRect();
   // The single-column reader can be scrolled to the chapter list on close.
   const top=phone.matches?desk.getBoundingClientRect().top:rect.top;
   const small=phone.matches,w=rect.width/(small?1:2),h=small?Math.min(rect.height,w*1.4):rect.height;
   const copy=source.cloneNode(true);
   copy.className='liftoff';copy.removeAttribute('id');copy.inert=true;
   const model=$('.cover-model',copy);model.removeAttribute('id');model.style.transform=getComputedStyle($('#hero-volume')).transform;
   copy.style.cssText=`position:fixed;left:${first.left}px;top:${first.top}px;width:${first.width}px;height:${first.height}px;--width:${first.width}px;perspective:${first.width*3.35}px;z-index:9;pointer-events:none;transform-origin:0 0;`;
   reader.append(copy);reader.dataset.state='opening';
   const dx=rect.left+(small?0:w)-first.left,dy=top-first.top;
   const params={duration:reverse?785:1230,easing:'cubic-bezier(.39,.05,.23,1)',direction:reverse?'reverse':'normal',fill:'both'};
   const pose=`translate(${dx}px,${dy}px) scale(${w/first.width},${h/first.height})`;
   const tracks=[
    copy.animate([{transform:'none'},{transform:pose,offset:.52,opacity:1},{transform:pose,offset:.87,opacity:1},{transform:pose,opacity:0}],params),
    model.animate([{transform:model.style.transform},{transform:'rotateX(4deg) rotateY(-4deg)',offset:.33},{transform:'none',offset:.55},{transform:'none'}],params),
    $('.front-board',copy).animate([{transform:'translateZ(1px)'},{transform:'rotateY(-2deg)',offset:.3},{transform:'rotateY(-55deg)',offset:.53},{transform:'rotateY(-145deg)',offset:.76},{transform:'rotateY(-179.8deg)'}],params),
    $('.reader-shell').animate([{opacity:0,transform:'scale(.965)'},{opacity:0,offset:.32},{opacity:1,offset:.53,transform:'none'},{opacity:1}],params),
    reader.animate([{backgroundColor:'rgba(3,4,12,.03)'},{backgroundColor:'#060918',offset:.55},{backgroundColor:'#060918'}],params)
   ];
   for(const layer of $$('.volume-edge,.volume-back',copy)){
     tracks.push(layer.animate([{opacity:1},{opacity:1,offset:.37},{opacity:0,offset:.51},{opacity:0}],params))
   }
   if(!small)tracks.push(pages.animate([
     {clipPath:'inset(-20% -15% -20% 50%)'},
     {clipPath:'inset(-20% -15% -20% 50%)',offset:.55},
     {clipPath:'inset(-20% -15% -20% 0%)',offset:.82},
     {clipPath:'inset(-20% -15% -20% -15%)'}
   ],params));
   $('#cover-button').style.visibility='hidden';
   stop=()=>{tracks.forEach(a=>a.cancel());copy.remove();$('#cover-button').style.visibility='';reader.dataset.state='reading';stop=()=>{}};
   tracks[0].onfinish=()=>{stop();if(reverse)finish()};
   return true;
 }
 function open(id,el,record=true){
   const i=id==='about'?0:id==='end'?last():projects().findIndex(p=>p.id===id)+1;
   if(!i&&id!=='about')return false;
   if(reader.open){backing=false;$('.reader-shell').inert=false;turn(i);return true}
   trigger=el;returnY=scrollY;fromBook=!i;backing=false;
   if(record)history.pushState({reader:true},'',href(i));
   jump.innerHTML=options(['Contents',...projects().map(p=>p.name),'Colophon'],i);
   reader.showModal();wheel.reset();reader.dataset.state='reading';commit(i,false);$('#close-reader').focus({preventScroll:true});
   if(!opening()&&!reduce.matches)reader.animate([{opacity:.3},{opacity:1}],{duration:240});
   return true;
 }
 function finish(){
   $('.reader-shell').inert=false;reader.close();pages.replaceChildren();scrollTo(0,returnY);
   if(trigger?.isConnected)trigger.focus({preventScroll:true});
   else if(!history.state?.reader&&location.hash==='#archive')$('#archive').scrollIntoView();
   backing=false;
 }
 function close(){
   if(!reader.open)return false;
   backing=true;
   if(notes.open)notes.close();stop();cancelTurn();wheel.reset();
   $('.reader-shell').inert=true;
   if(!opening(true))finish();return true;
 }
 function leave(){
   if(backing)return;backing=true;
   if(history.state?.reader)history.back();
   else{history.replaceState(null,'',fromBook?'/':'/#archive');close()}
 }
 function shuffle(el){
   const p=surprise(projects(),reader.open?key(active?.to??n):previous);if(!p)return;previous=p.id;
   if(reader.open)turn(projects().indexOf(p)+1);
   else open(p.id,el);
 }
 jump.onchange=()=>{
   const i=Number(jump.value);
   jump.value=String(n);
   turn(i,i===0);
 };
 $('#prev').onclick=()=>advance(-1);$('#next').onclick=()=>advance(1);$('#toc').onclick=()=>turn(0,true);
 $('#close-reader').onclick=leave;reader.oncancel=e=>{e.preventDefault();leave()};
 function protectedInput(e){
   return backing||notes.open||e.ctrlKey||e.metaKey||e.altKey||
     e.target.closest('select,option,video,audio,textarea,input,[contenteditable="true"],[role="menu"]')||
     window.getSelection?.()?.toString();
 }
 reader.addEventListener('keydown',e=>{
   if(protectedInput(e))return;
   const steps={ArrowRight:1,ArrowLeft:-1,PageUp:-1,PageDown:1};
   if(Object.hasOwn(steps,e.key)){e.preventDefault();advance(steps[e.key])}
   if(e.key==='Home'||e.key==='End'){e.preventDefault();turn(e.key==='Home'?0:last(),e.key==='Home')}
 });
 // A pointer swipe can also produce a click after pointerup.
 let press=null;
 desk.addEventListener('pointerdown',e=>{press={x:e.clientX,y:e.clientY}});
 desk.addEventListener('pointercancel',()=>{press=null});
 swipe(desk,d=>{if(!window.getSelection?.()?.toString())advance(d)});
 reader.addEventListener('wheel',e=>{
   if(protectedInput(e))return;
   const {horizontal,delta}=wheelPixels(e,innerHeight);
   if(!delta)return;
   // Let native text scrolling own the entire gesture, including momentum
   // reaching an edge. Horizontal trackpad movement always crosses the spine.
   const panel=phone.matches?desk:e.target.closest('.text-page,.chapters,.welcome');
   const native=!active&&!horizontal&&canScroll(panel,delta);
   const step=wheel.push(delta,performance.now(),native);
   if(native)return;
   if(e.cancelable)e.preventDefault();
   if(step)advance(step);
 },{passive:false});
 notes.onclose=()=>{if(!notes.open)notes.replaceChildren()};
 notes.onclick=e=>{if(e.target===notes&&e.clientX<notes.getBoundingClientRect().left)notes.close()};
 reader.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  // Hit-test the spread even during a turn, when the desk receives pointer
  // events in place of the inert animated sheets. Queue at most one step.
  if(!b&&e.detail&&e.target.closest('.desk')&&!e.target.closest('a,label')&&!protectedInput(e)){
    const start=press;press=null;
    if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)return;
    const r=pages.getBoundingClientRect();
    if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
      advance(e.clientX<r.left+r.width/2?-1:1);
    }
    return;
  }
  if(active&&(pages.contains(e.target)||e.target.closest('#actions'))){e.preventDefault();e.stopPropagation();return}
  if(!b)return;
  if(b.hasAttribute('data-go'))return turn(+b.dataset.go);
  const p=projects()[n-1];
  if(!p||!b.matches('[data-notes],[data-share]'))return;
  notes.innerHTML=`<button class="round-button x" data-close aria-label="Close panel">${icon('close')}</button><div class="panel">${b.hasAttribute('data-notes')?detail(p):'<h2 id="detail-title">Share your page</h2>'}</div>`;
  notes.showModal();
  if(b.hasAttribute('data-share')){
    // Share and Behind the Build reuse this dialog. Only update the panel that requested the module.
    const panel=$('.panel',notes);
    const module=await import('./share.js').catch(()=>null);
    if(!notes.open||!panel.isConnected)return;
    if(module)module.share(panel,p);
    else panel.append('Sharing controls could not load. You can copy the project link from the address bar.');
  }
 });
 function finishMotion(){
   if(!reader.open)return;
   stop();
   if(backing){cancelTurn();finish();return}
   queued=null;settleTurn();
 }
 reduce.addEventListener('change',finishMotion);
 window.addEventListener('resize',finishMotion);
 phone.addEventListener('change',()=>{
   if(!reader.open||backing)return;
   finishMotion();
   if(n&&n!==last())commit(n,false);
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finishMotion()});
 return {open,close,shuffle};
}
