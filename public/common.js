import {engraving} from './engravings.js';
import {categories,palettes,source,notes,validLink} from './catalogue.js';
export const $=(q,root=document)=>root.querySelector(q), $$=(q,root=document)=>[...root.querySelectorAll(q)];
export const reduce=matchMedia('(prefers-reduced-motion: reduce)');
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const pad=n=>String(n).padStart(2,'0');
const icons={
 mail:'M3 4.5h18a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1ZM2 6l10 7 10-7',
 close:'M6 6l12 12M6 18L18 6',plus:'M5 12h14M12 5v14',out:'M5 19 19 5M6 5h13v13',menu:'M3 6h18M3 12h18M3 18h18',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2.8 0 5-4m4-4q2-4 4-4h3m-3-3 3 3-3 3',
 play:'M6 4v16l13-8Z',pause:'M8 5v14M16 5v14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
 filter:'M3 7h8m4 0h6M3 17h3m4 0h11M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 share:'M12 15V2m-4 4 4-4 4 4M6 10H4v11h16V10h-2',download:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',copy:'M9 9h12v12H9zM15 6V3H3v12h3'
};
export const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[n]}"/></svg>`;
export const glyphs=(root=document)=>$$('[data-i]',root).forEach(n=>n.innerHTML=icon(n.dataset.i));
export function swipe(el,act){
 let start;
 el.addEventListener('pointerdown',e=>{if(!e.target.closest('button,a,select,input,video'))start=[e.clientX,e.clientY];else start=null});
 el.addEventListener('pointerup',e=>{if(!start)return;const dx=start[0]-e.clientX,dy=start[1]-e.clientY;start=null;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy))act(Math.sign(dx))});
 el.addEventListener('pointercancel',()=>start=null);
}
export async function request(url,input){
 const options={cache:'no-store'};
 if(input!==undefined){
  const upload=input instanceof FormData;
  Object.assign(options,{method:'POST',headers:{'X-Yearbook':'2026',...(!upload&&{'Content-Type':'application/json'})},body:upload?input:JSON.stringify(input)});
 }
 const res=await fetch(url,options);
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'Try again shortly.');
 return data;
}
export const options=(values,value)=>values.map((s,i)=>`<option value="${i}" ${i===value?'selected':''}>${esc(s)}</option>`).join('');
export function theme(p){
 const [,base,ink,glow]=palettes[p.palette]||palettes[0];
 const angle=[...p.name].reduce((s,c)=>s+c.charCodeAt(0),0)%34-17;
 const measure=Array.from(p.name).reduce((n,k)=>n+(/[WQMG@%]/.test(k)?1.44:/[ilj .,'’]/.test(k)?.46:1),0);
 const fit=Math.max(3.12,Math.min(5.1,28/Math.sqrt(Math.max(1,measure))));
 return `--fit:${fit.toFixed(2)}cqw;--base:${base};--tint:${ink};--glow:${glow};--x:${Number(p.x??50)}%;--y:${Number(p.y??50)}%;--slant:${angle}deg`;
}
const art=(p,lazy)=>`<div class="art ${p.artwork&&!p.image&&!p.video||source(p).includes('/chapters/')?'cutout':'media'}">${engraving(p)}<img src="${esc(source(p))}" alt="${esc(p.name)} artwork" ${lazy?'loading="lazy" decoding="async"':''}></div>`;
export const label=p=>categories[p.chapter];
function contact(p,compact=false){
 if(!p.contactEmail)return '';
 const email=esc(p.contactEmail);
 return `<a class="builder-email${compact?' compact':''}" href="mailto:${email}" title="${email}" aria-label="Email ${esc(p.builder)} at ${email}">${icon('mail')}${compact?'':`<span>${email}</span>`}</a>`;
}
export function card(p,i,preview=false){
 const title=preview?esc(p.name):`<a class="project-read" data-project="${esc(p.id)}" aria-label="Read ${esc(p.name)} in the yearbook" href="/#project/${esc(p.id)}">${esc(p.name)}</a>`;
 return `<article class="project" style="${theme(p)}">
 <div class="illustration">${art(p,true)}</div><span class="index">${pad(i)}</span>
 <div class="caption"><span class="genre">${esc(label(p))}</span><h3>${title}</h3><p>${esc(p.tagline.replace(/\n/g,' '))}</p></div>
 <div class="credit"><span>${esc(p.builder)}${preview?'':contact(p,true)}</span>${preview?'':primary(p)}</div></article>`;
}
export function spread(p,i,total,unabridged=false){
 const long=!unabridged&&p.description.length>295;
 let desc=long?p.description.slice(0,280).replace(/\s+\S*$/,'')+'…':p.description;
 return `<article class="sheet layout${p.layout} ${p.name.length>36?'long':''}" style="${theme(p)}">
 <div class="art-page">${art(p,false)}<span class="folio">${pad(i*2+(p.layout===1?2:1))}</span></div>
 <div class="text-page">
 <div class="running"><span>${esc(label(p))}</span><span>${esc(p.date||'2026')}</span></div>
 <div class="text-block"><h2>${esc(p.name)}</h2><div class="author"><span>By ${esc(p.builder)}${contact(p)}</span>${primary(p)}</div>
 <h3>${esc(p.tagline)}</h3><p>${esc(desc)}</p>${long?'<button class="link" data-notes>Read full description</button>':''}</div>
 <div class="running foot"><span>${esc(p.kind||p.status)}</span><span>${pad(i*2+(p.layout===1?1:2))}</span></div>
 </div></article>`;
}
// Additional destinations supplied with the Campus Showcase submissions.
function destinations(p){
 const result=[];
 function add(url,title){
   if(url&&validLink(url)&&!result.some(d=>d.url===url))result.push({url,title});
 }
 if(p.url&&validLink(p.url)){
   const host=new URL(p.url).hostname;
   add(p.url,host==='github.com'?'View GitHub':host==='drive.google.com'?'View collection':'Open project');
 }
 add(p.github,'View GitHub');add(p.demo,'Watch demo');
 return result;
}
function destinationLink(p,d,cls){
 const title=esc(d.title);
 if(!d.url)return `<span class="unavailable">${title}</span>`;
 return `<a class="${cls}" aria-label="${title} · ${esc(p.name)}" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${title}</a>`;
}
function primary(p){
 const d=destinations(p)[0];
 return d?destinationLink(p,d,'project-link'):'';
}
export function links(p,secondary=false){
 return destinations(p).slice(secondary?1:0).map(d=>destinationLink(p,d,'btn project-destination')).join('');
}
export function detail(p){
 return `<span class="kicker">${esc(label(p))} · Behind the Build</span><h2 id="detail-title">${esc(p.name)}</h2><p>By ${esc(p.builder)} · ${esc(p.date)}${contact(p)}</p>
 ${p.video?`<video controls playsinline poster="${esc(p.artwork)}" src="${esc(p.video)}"></video>`:''}
 <h3>The idea</h3><p>${esc(p.description)}</p>
 ${Object.entries(notes).filter(([k])=>p[k]&&p[k]!=='Not Applicable'&&p[k]!==p.description).map(([k,v])=>`<h3>${esc(v)}</h3><p>${esc(p[k])}</p>`).join('')}
 <div class="row">${links(p)}</div>
 ${[p.cover,...(p.images||[])].filter(Boolean).map((s,i)=>`<a href="${esc(s)}" target="_blank" rel="noopener"><img src="${esc(s)}" loading="lazy" alt="${esc(p.name)} supporting image ${i+1}"></a>`).join('')}`;
}
export function allowedStorage(){
 try{return localStorage}catch{return null}
}
