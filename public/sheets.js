import {sequence,progressAt,sheetGeometry,clamp} from './paper-motion.mjs';

function layer(className) {
  const el=document.createElement('div');
  el.className=className;
  return el;
}

// Build the sampled pages once. Only sheets currently in the air have strips.
// The flat left and right stacks expose the next physical page under each turn.
export function animateSheets({reader,pages,desk,from,to,render,single,controls,contents,onLand}) {
  const plan=sequence(from,to), forward=to>from;
  const rect=pages.getBoundingClientRect(), surface=desk.getBoundingClientRect();
  const w=rect.width/(single?1:2);
  const height=single?surface.height-(parseFloat(getComputedStyle(desk).paddingBottom)||0):rect.height;
  let finalHeight=height;
  if(single){
    // Link buttons can occupy one or two lines. Measure them offscreen so
    // the incoming art has its final dimensions before the controls commit.
    const footer=reader.querySelector('.reader-bottom');
    const old=reader.querySelector('#actions');
    const gap=parseFloat(getComputedStyle(footer).rowGap)||0;
    if(!old.hidden)finalHeight+=old.getBoundingClientRect().height+gap;
    if(controls){
      const probe=layer('reader-actions');
      probe.inert=true;probe.innerHTML=controls;
      probe.style.cssText='position:fixed;visibility:hidden;left:3%;width:94%';
      footer.append(probe);
      finalHeight-=probe.getBoundingClientRect().height+gap;
      probe.remove();
    }
  }
  const count=single?9:plan.length===1?16:10;
  const scene=layer('turn-scene'+(single?' one-page':''));
  scene.inert=true;
  scene.setAttribute('aria-hidden','true');
  scene.style.cssText='left:'+rect.left+'px;top:'+(single?surface.top:rect.top)+'px;width:'+rect.width+'px;height:'+Math.max(height,finalHeight)+'px;--distance:'+Math.max(1450,w*6.4)+'px';
  const stocks=[layer('stock verso'),layer('stock recto')];
  scene.append(...stocks);
  const sample=new Map(),scrolls=new Map();
  const current=pages.firstElementChild;
  for (const i of [from,...plan.map(s=>s.to)]) {
    let plate;
    if (i===from) plate=current.cloneNode(true);
    else {
      const holder=layer('holder');
      holder.innerHTML=render(i);
      plate=holder.firstElementChild;
    }
    // Reuse the etching paths rather than duplicating their SVG trees across bands.
    for (const svg of plate.querySelectorAll('.etching')) {
      const group=document.createElementNS('http://www.w3.org/2000/svg','g');
      group.id='printing-'+i;
      group.append(...svg.childNodes);
      const defs=document.createElementNS(group.namespaceURI,'svg');
      defs.setAttribute('width',0);defs.setAttribute('height',0);
      defs.style.position='absolute';defs.append(group);scene.append(defs);
      svg.innerHTML='<use href="#'+group.id+'"/>';
    }
    plate.style.width=rect.width+'px';
    if(single)plate.style.setProperty('--page-height',(i===from?height:finalHeight)+'px');
    sample.set(i,plate);
    if(i===from) {
      for(const el of current.querySelectorAll('.welcome,.text-page,.chapters')){
        if(el.scrollTop)scrolls.set('.'+el.classList[0],el.scrollTop);
      }
    }
  }
  reader.append(scene);
  // Match the viewport of the real scroll surface for both ends of a phone turn.
  if(single){
    sample.get(from).style.top=(rect.top-surface.top)+'px';
    if(contents){
      const plate=sample.get(to);
      stocks[1].append(plate);
      const chapter=plate.querySelector('.chapters');
      const offset=chapter ? Math.min(chapter.offsetTop,Math.max(0,plate.offsetHeight-finalHeight)) : 0;
      plate.style.top=-offset+'px';
      plate.remove();
    }
  }
  function restoreScroll(root) {
    for(const [selector,top] of scrolls)for(const el of root.querySelectorAll(selector))el.scrollTop=top;
  }
  function expose(side,i) {
    if(single && !side)return;
    const stack=stocks[side];
    if(stack.dataset.spread===String(i))return;
    stack.dataset.spread=i;
    stack.replaceChildren(sample.get(i).cloneNode(true));
    if(i===from)restoreScroll(stack);
  }
  function faceTemplate(i,left) {
    const node=layer(left?'face reverse':'face');
    const ink=sample.get(i).cloneNode(true);
    if(single&&left&&ink.querySelectorAll('.art-page').length) {
      // The phone stacks art and text on one surface. Print the illustration
      // alone on the reverse so its paragraph never appears twice in a fold.
      ink.querySelector('.text-page').remove();
      ink.style.height='var(--page-height)';
      ink.style.top='0';
    }else if(!single) {
      // Preserve the spread grid, but only lay out the printed half we can see.
      const keepLeft=ink.classList.contains('layout1')?1:0;
      const page=ink.children[left?keepLeft:1-keepLeft];
      ink.replaceChildren(page);
      page.style.gridColumn=left?'1':'2';
    }
    node.append(ink);
    return node;
  }
  function lift(s,k) {
    const leaf=layer('turn'),shade=layer('cast');
    leaf.dataset.from=s.from;leaf.dataset.to=s.to;
    const right=faceTemplate(forward?s.from:s.to,false);
    const left=faceTemplate(forward?s.to:s.from,true);
    if(single)leaf.style.height=((forward?s.from:s.to)===from?height:finalHeight)+'px';
    const strips=[];
    const span=w/count;
    for(let j=0;j<count;j++){
      const strip=layer('strip');
      const width=span+(j===count-1?0:.68);
      strip.style.width=width+'px';
      const front=right.cloneNode(true);
      front.firstElementChild.style.left=(-(single?0:w)-j*span)+'px';
      strip.append(front);
      // On a phone the inner bands move beyond the screen before their
      // reverse would become visible. Print the outer curl on both sides.
      if(!single||j>=Math.floor(count*.32)){
        const back=left.cloneNode(true);
        back.firstElementChild.style.left=(j*span+width-w)+'px';
        strip.append(back);
      }
      const dim=layer('fold-light'),reverse=layer('fold-light back');
      strip.append(dim,reverse);
      leaf.append(strip);
      strips.push({strip,dim,reverse});
    }
    scene.append(shade,leaf);
    if(!k)restoreScroll(leaf);
    if(forward)expose(1,s.to);
    s.parts={leaf,shade,strips,k};
  }
  function draw(s,q) {
    const {leaf,shade,strips,k}=s.parts;
    const phase=single?(forward?q:1-q)*.8:q;
    const arc=sheetGeometry(phase,w,count,s.flex);
    const mirrored=!single&&!forward;
    const air=Math.sin(Math.PI*q);
    // Nearest leaf wins while two successive sheets share the same half.
    const order=single?(forward?plan.length-k:k):Math.round(500*air);
    leaf.style.zIndex=String(10+2*order);
    shade.style.zIndex=String(9+2*order);
    for(let j=0;j<count;j++){
      const g=arc[j],{strip,dim,reverse}=strips[j],a=mirrored?Math.PI-g.angle:g.angle;
      const x=mirrored?-g.x:g.x;
      strip.style.transform='translate3d('+x+'px,'+g.y+'px,'+(g.z+.7)+'px) rotateY('+(-a)+'rad) skewY('+Math.atan(g.slope)+'rad)';
      const shadow=Math.max(0,1-g.light);
      // Opacity on the unprinted layers is composited without restyling the text.
      dim.style.opacity=reverse.style.opacity=shadow.toFixed(3);
    }
    const tip=arc.at(-1),reach=(tip.x+tip.width*Math.cos(tip.angle))*(mirrored?-1:1);
    const half=w*(.105+.32*air);
    shade.style.opacity=(air*(plan.length>1?.64:.81)).toFixed(3);
    shade.style.transform='translateX('+((single?0:w)+reach*.97-half)+'px) scaleX('+2*half/rect.width+')';
  }
  expose(0,from);
  expose(1,from);
  let frame=0,last,elapsed=0;
  function remove(){
    cancelAnimationFrame(frame);
    scene.remove();
  }
  function animate(now) {
    // Do not jump past an entire leaf after a slow decode or a stalled frame.
    elapsed+=last===undefined?0:clamp(now-last,0,60);
    last=now;
    let pending=false;
    for(const [k,s] of plan.entries()){
      const t=(elapsed-s.start)/s.duration;
      if(s.done)continue;
      if(t<0){pending=true;continue}
      if(!s.parts) {
        lift(s,k);
        if(!forward&&!single)expose(0,s.to);
      }
      if(t>=1) {
        if(forward)expose(0,s.to);else expose(1,s.to);
        s.parts.leaf.remove();s.parts.shade.remove();s.parts=null;
        s.done=true;
      } else {
        draw(s,progressAt(clamp(t,0,1)));
        pending=true;
      }
    }
    if(pending)frame=requestAnimationFrame(animate);
    else onLand();
  }
  frame=requestAnimationFrame(animate);
  return remove;
}
