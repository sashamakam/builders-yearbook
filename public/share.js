import {esc,icon,$} from './common.js';
import {palettes,source} from './catalogue.js';

export async function poster(p,url,square){
 await Promise.all([document.fonts.load('500 86px "Folio Display"'),document.fonts.load('600 35px Manrope')]);
 const art=new Image();art.src=source(p);await art.decode();
 const c=document.createElement('canvas'),w=1600,h=square?1600:2000;
 c.width=w;c.height=h;
 const g=c.getContext('2d'),[,base,ink,glow]=palettes[p.palette];
 const bg=g.createRadialGradient(800,h*.31,30,800,h*.31,w*.68);
 bg.addColorStop(0,glow);bg.addColorStop(.46,base);bg.addColorStop(1,'#080c1e');
 g.fillStyle=bg;g.fillRect(0,0,w,h);
 g.lineWidth=2;g.strokeStyle=ink+'99';g.strokeRect(56,56,w-112,h-112);
 g.save();g.beginPath();g.rect(57,57,w-114,h-114);g.clip();
 for(let i=0;i<6;i++){g.strokeStyle=ink+'2b';g.beginPath();g.ellipse(800,h*.344,660+i*87,h*.14+i*22,-.32,0,2*Math.PI);g.stroke()}
 g.restore();
 const scale=Math.min(1230/art.naturalWidth,(h*.395)/art.naturalHeight);
 g.save();g.shadowBlur=50;g.shadowColor='#02031899';g.drawImage(art,800-art.naturalWidth*scale/2,h*.347-art.naturalHeight*scale/2,art.naturalWidth*scale,art.naturalHeight*scale);g.restore();
 g.textAlign='center';g.textBaseline='middle';
 function fill(text,y,size,color,font='Manrope',max=1330){
   g.font='500 '+size+'px "'+font+'"';g.fillStyle=color;g.fillText(text,800,y,max);
 }
 function fit(text,center,start,height,font,color){
   let lines=[],size=start;
   for(;size>=25;size-=2){
     g.font='500 '+size+'px "'+font+'"';
     lines=[];let part='';
     for(const word of text.split(/\s+/)){
       if(g.measureText((part+' '+word).trim()).width>1310&&part){lines.push(part);part=''}
       for(const ch of word){
        if(g.measureText(part+ch).width>1310){lines.push(part);part=''}
        part+=ch;
       }
       part+=' ';
     }
     if(part.trim())lines.push(part.trim());
     if(lines.length*size*1.17<=height)break;
   }
   lines.forEach((t,i)=>fill(t.trim(),center+(i-(lines.length-1)/2)*size*1.17,size,color,font));
 }
 fill('OPENAI STUDENT COLLECTIVE    ·    MIT MANIPAL    ·    2026 EDITION',h*.084,30,ink);
 fit(p.name,h*.651,120,h*.196,'Folio Display','#faf8ff');
 fit('By '+p.builder,h*.79,48,h*.09,'Manrope',ink);
 g.fillStyle=ink+'77';g.fillRect(160,h*.855,w-320,2);
 fill('The Builders’ Yearbook',h*.893,56,'#ffffff','Folio Display');
 fill(url.replace(/^https?:\/\//,''),h*.94,26,ink);
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Could not export the page.')),'image/png'));
}
export function share(panel,p){
 const url=new URL('/project/'+p.id,location.origin).href;
 panel.insertAdjacentHTML('beforeend',`<p>${esc(p.name)} · ${esc(p.builder)}</p>
 <input class="share-url" aria-label="Project link" value="${esc(url)}" readonly>
 <div class="row"><button class="btn" data-copy>${icon('copy')} Copy link</button>${navigator.share?'<button class="btn" data-native>Share…</button>':''}
 <a class="btn" href="https://wa.me/?text=${encodeURIComponent(p.name+' · '+url)}" rel="noopener noreferrer" target="_blank">WhatsApp</a></div>
 <h3>Project poster</h3><div class="row"><label class="picker"><select aria-label="Poster format"><option value="portrait">Portrait 4:5</option><option value="square">Square 1:1</option></select>${icon('down')}</label>
 <button class="btn primary" data-save>${icon('download')} Download PNG</button></div><p role="status"></p>`);
 const tell=s=>$('[role=status]',panel).textContent=s;
 $('[data-copy]',panel).onclick=async()=>{try{await navigator.clipboard.writeText(url);tell('Link copied.')}catch{$('input',panel).select();tell('Copy the selected link.')}};
 const native=$('[data-native]',panel);
 if(native)native.onclick=()=>navigator.share({title:p.name,text:p.name+' by '+p.builder,url}).catch(()=>{});
 $('[data-save]',panel).onclick=async e=>{
  const b=e.currentTarget; b.disabled=true;tell('Preparing your poster…');
  try{
    const file=await poster(p,url,$('select',panel).value==='square'),a=document.createElement('a');
    a.href=URL.createObjectURL(file);a.download=p.id+'-yearbook.png';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);tell('Your poster is ready.');
  }catch{tell('The artwork could not be exported. Please reload and try again.')}finally{b.disabled=false}
 };
}
