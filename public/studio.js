import {$,$$,esc,request,icon,options,allowedStorage,card,spread} from './common.js';
import {categories,workshops,stages,palettes,layouts,required,limits,issues,whenOpen} from './catalogue.js';

const labels={builder:'Builder name(s)',name:'Project name',tagline:'One-line description',description:'Detailed description',tech:'Technologies used',tags:'Tags',url:'Live project URL',github:'GitHub repository URL',demo:'Video demonstration URL',ai:'How did you use AI?',challenge:'What was your biggest challenge?',learned:'What did you learn?',future:'What would you improve next?',note:'Project notes',problem:'The problem',workings:'How it works'};
const first=['builder','name','tagline','description','chapter','status','tech','workshop','tags'];
const second=['problem','workings','ai','challenge','learned','future','url','github','demo'];
const choices={chapter:['Primary chapter',categories],status:['Project status',stages],workshop:['Workshop or studio session',workshops]};
const multimode=['description','ai','challenge','learned','future','note','problem','workings'];
const links=['url','github','demo'];

export function fields(p,keys=[...first,...second,'note'],legacy=false){
 return keys.map(k=>{
   const label=choices[k]?.[0]||labels[k],isRequired=required.includes(k)||k==='chapter'||(k==='status'&&!legacy);
   const attrs=`name="${k}" ${isRequired?'required':''} aria-describedby="hint-${k}"`;
   let input;
   if(choices[k]){
    input=`<div class="picker"><select ${attrs}><option value="">${k==='workshop'?'Select if applicable':'Choose one'}</option>${k==='chapter'?options(categories,p.chapter):choices[k][1].map(v=>`<option ${v===p[k]?'selected':''}>${esc(v)}</option>`).join('')}</select>${icon('down')}</div>`;
   }else{
    const hint=k==='builder'?'Separate names with commas':links.includes(k)?'https://':k==='tech'?'Separate tools with commas':k==='tags'?'Separate tags with commas':'';
    input=multimode.includes(k)?`<textarea ${attrs} maxlength="${limits[k]}" rows="${k==='description'?5:3}">${esc(p[k])}</textarea>`:
     `<input ${attrs} type="${links.includes(k)?'url':'text'}" placeholder="${hint}" maxlength="${limits[k]}" value="${esc(p[k])}">`;
   }
   return `<label class="field ${['description','builder','tagline','note'].includes(k)?'full':''}"><span>${label}${isRequired?' *':''} ${limits[k]?`<small data-counter="${k}">${p[k]?.length||0} / ${limits[k]}</small>`:''}</span>${input}<small class="error" id="hint-${k}" data-error="${k}"></small></label>`;
 }).join('');
}
export function readFields(form,p){
 for(const el of $$('input[name],textarea[name],select[name]',form)){
   const k=el.name;
   if(!Object.hasOwn(limits,k)&&!choices[k])continue;
   p[k]=k==='chapter'?(el.value===''?null:Number(el.value)):el.value;
   const counter=$('[data-counter="'+k+'"]',form);if(counter)counter.textContent=el.value.length+' / '+limits[k];
 }
}
export function design(p){
 return `<fieldset><legend>Colour palette</legend><div class="palettes">${palettes.map(([name,bg,tint],i)=>`<button type="button" data-palette="${i}" aria-pressed="${p.palette===i}"><i style="background:linear-gradient(125deg,${bg} 50%,${tint} 51%)"></i>${name}</button>`).join('')}</div></fieldset>
 <fieldset><legend>Page layout</legend><div class="layouts">${layouts.map((name,i)=>`<button type="button" data-layout="${i}" aria-pressed="${p.layout===i}"><span class="diagram d${i}"><i></i><i></i></span>${name}</button>`).join('')}</div></fieldset>
 ${!p.artwork&&(p.cover||p.images?.length)?`<label class="check"><input type="checkbox" id="fallback" ${p.fallback?'checked':''}>Use the chapter illustration instead of my image</label>
 <div class="positions" ${p.fallback?'hidden':''}><label>Horizontal crop<input type="range" data-axis="x" min="0" max="100" value="${p.x}"></label><label>Vertical crop<input type="range" data-axis="y" min="0" max="100" value="${p.y}"></label></div>`:''}
 <div class="row views"><button type="button" class="btn" data-sample="spread" aria-pressed="true">Yearbook</button><button type="button" class="btn" data-sample="card" aria-pressed="false">Archive card</button><button type="button" class="btn" data-sample="mobile" aria-pressed="false">Mobile</button></div>
 <div class="proof"></div>`;
}
export function liveDesign(root,p,index=1){
 let mode=innerWidth<760?'mobile':'spread';
 const preview=$('.proof',root);
 $$('[data-sample]',root).forEach(button=>button.setAttribute('aria-pressed',button.dataset.sample===mode));
 function paint(){
   const project={...p,name:p.name||'Untitled',tagline:p.tagline||'',description:p.description||'',chapter:p.chapter??0};
   preview.innerHTML=mode==='card'?card(project,index,true):`<div class="sample ${mode==='mobile'?'portrait':''}">${spread(project,index,1)}</div>`;
   const sample=$('.sample',preview);
   if(sample&&mode==='spread'&&preview.clientWidth<775){
     sample.style.width='850px';
     sample.style.zoom=String((preview.clientWidth-24)/850);
   }
   const more=$('[data-notes]',preview);
   if(more){more.type='button';more.onclick=()=>{$('.text-block p',preview).textContent=project.description;more.remove()}}
 }
 for(const k of ['layout','palette','sample']){
   const group=$$('[data-'+k+']',root);
   for(const button of group)button.onclick=()=>{
     group.forEach(b=>b.setAttribute('aria-pressed',b===button));
     if(k==='sample')mode=button.dataset.sample;else p[k]=Number(button.dataset[k]);
     paint();
   };
 }
 for(const slider of $$('[data-axis]',root))slider.oninput=()=>{p[slider.dataset.axis]=Number(slider.value);paint()};
 const fb=$('#fallback',root);
 if(fb)fb.onchange=()=>{p.fallback=fb.checked;$('.positions',root).hidden=fb.checked;paint()};
 paint();return paint;
}
export async function compress(file,onSample){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>10*1024*1024)throw Error('Choose a JPG, PNG or WebP image up to 10 MB.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const ascii=(a,b)=>String.fromCharCode(...bytes.slice(a,b));
 if(!(bytes[0]===255&&bytes[1]===216||bytes[0]===137&&ascii(1,4)==='PNG'||ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'))throw Error('The file does not match a supported image.');
 let img;
 try{img=await createImageBitmap(file)}catch{throw Error('This image could not be opened. Export it as a JPG and try again.')}
 if(img.width*img.height>50000000){img.close();throw Error('Choose a smaller image, up to 50 megapixels.')}
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
 const scale=Math.min(1,1800/Math.max(img.width,img.height));
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
 g.fillStyle='#10152c';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 if(onSample){
   const thumbnail=document.createElement('canvas');thumbnail.width=thumbnail.height=24;
   const probe=thumbnail.getContext('2d',{willReadFrequently:true});
   probe.drawImage(canvas,0,0,24,24);
   onSample(probe.getImageData(0,0,24,24).data,canvas.width/canvas.height)
 }
 for(const q of [.86,.75,.6,.44]){
   const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',q));
   if(blob?.size&&blob.size<=1250000)return blob;
 }
 throw Error('Try a smaller image. This one could not be compressed enough.');
}
// Use a saturation-weighted hue vote on the local 24 × 24 thumbnail.
// Low-chroma covers and text-only projects default to the chapter palette.
export function suggestion(p,pixels,ratio){
 const hues=[241,209,268,180,334,34],score=hues.map(()=>0);
 for(let i=0;pixels&&i<pixels.length;i+=4){
   const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
   const hi=Math.max(r,g,b),lo=Math.min(r,g,b),sat=hi-lo;
   if(sat<22||hi<38)continue;
   const h=(((hi===r?(g-b)/sat:hi===g?(b-r)/sat+2:(r-g)/sat+4)*60)+360)%360;
   const distances=hues.map(x=>180-Math.abs(Math.abs(x-h)-180));
   score[distances.indexOf(Math.min(...distances))]+=sat*(1-Math.abs(hi+lo-255)/510);
 }
 const best=Math.max(...score);
 const palette=best?score.indexOf(best):[0,2,1,3,4,5,3,1][p.chapter]??0;
 const layout=ratio>.59&&ratio<1.04?2:(p.description?.length>320||p.name.length>34?1:0);
 return {palette,layout}
}
const draft='builders-studio-2026';
const closeButton=`<button type="button" class="round-button x" data-close aria-label="Close Studio">${icon('close')}</button>`;
const statusNames={pending:'In review',published:'Published',changes:'Changes requested',rejected:'Not selected',unpublished:'Unpublished'};
export async function openStudio(modal,config,revisionToken=''){
 let storage=allowedStorage();
 const panel=content=>modal.innerHTML=closeButton+'<div class="panel">'+content+'</div>';
 const explore='<a class="btn" data-close href="#archive">Explore Other Projects</a>';
 if(revisionToken){
   const result=await request('/api/status',{token:revisionToken});
   modal.addEventListener('close',()=>{if(location.hash.startsWith('#status/'))history.replaceState(null,'','/#archive')},{once:true});
   panel(`<span class="kicker">Submission · ${esc(result.id)}</span><h2>${esc(statusNames[result.state])}</h2><p>${esc(result.feedback)}</p><div class="row">${result.state==='changes'?'<button class="btn primary" id="revise">Submit a revised page</button>':result.state==='published'?`<a href="/project/${esc(result.id)}" class="btn">Open your page</a>`:explore}</div>`);
   if(result.state==='changes')$('#revise').onclick=begin;
 }else begin();
 function begin(){
  if(!whenOpen(config)){panel(`<h2>Submissions are closed</h2><p>You can still browse this edition.</p><div class="row">${explore}</div>`);return}
  const key=revisionToken?'builders-revision-'+revisionToken.slice(0,8):draft;
  const p={chapter:null,layout:0,palette:0,x:50,y:50,images:[],cover:'',fallback:false};
  let restored=false;
  try{
   const saved=JSON.parse(storage?.getItem(key)||'null');
   if(saved){for(const field of [...first,...second,'layout','palette','x','y'])if(Object.hasOwn(saved,field))p[field]=saved[field];restored=true}
  }catch{}
  let step=1,busy=false,done=false,files=[],timer,customised=restored;
  function saveDraft(){
    if(done||!storage)return;
    try{
      const {images,cover,consent,...text}=p;
      if([...first,...second].some(k=>text[k]))storage.setItem(key,JSON.stringify(text));
    }catch{storage=null}
  }
  function clear(){files.forEach(f=>URL.revokeObjectURL(f.url));files=[]}
  modal.addEventListener('close',()=>{clearTimeout(timer);saveDraft();clear();modal.innerHTML=''},{once:true});
  function show(){
   modal.innerHTML=`<div class="studio-head"><span>Yearbook Studio</span><span class="step">Step ${step} of 3</span>${closeButton}</div>
   <div class="meter"><span style="width:${step/3*100}%"></span></div>
   <form class="studio-body" novalidate>
   <h2 tabindex="-1">${['','Your project','Behind the Build','Design and preview your page'][step]}</h2>
   <p class="guidance">${step===1?'Separate team names with commas. Fields marked * are required.':step===2?'Everything here is optional. Add a link or upload JPG, PNG or WebP images up to 10 MB each.':'Preview your page before it goes to the co-leads for review. Page numbers are assigned at publication.'}</p>
   ${restored&&step===1?'<p class="draft">Draft restored. Please reattach images. <button type="button" class="link" id="discard">Discard draft</button></p>':''}
   ${step===1?`<div class="fields">${fields(p,first)}</div>`:step===2?`<div class="uploads">
    <label class="drop">${icon('plus')} Cover image<input type="file" accept="image/jpeg,image/png,image/webp" data-upload="cover"></label>
    <label class="drop">${icon('plus')} Screenshots (up to 4)<input type="file" multiple accept="image/jpeg,image/png,image/webp" data-upload="shot"></label></div>
    <div id="thumbs"></div><p role="alert" id="file-error" class="error"></p><div class="fields">${fields(p,second)}</div>`:
    `<div class="uploads"><label class="drop">${icon('plus')} <span data-cover-action>${p.cover?'Replace':'Upload'} cover</span><input type="file" accept="image/jpeg,image/png,image/webp" data-upload="cover"></label>
    <button class="btn" type="button" id="suggest">Suggest colours and layout</button></div>
    <div id="thumbs"></div><p role="alert" id="file-error" class="error"></p>
    <div id="design-review">${design(p)}</div><label class="check consent"><input type="checkbox" id="consent" required>I have permission to submit this material and agree to the public display of the project and credited builder names in the yearbook once approved.</label>
     <input name="company" class="trap" autocomplete="off" tabindex="-1" aria-hidden="true">`}
   <p id="form-error" class="error" role="alert" tabindex="-1"></p>
   <div class="form-actions">${step>1?'<button type="button" class="btn" id="back">Back</button>':'<small>Text drafts stay on this device.</small>'}
   <button type="submit" class="btn primary" id="continue">${step===3?'Submit for Review':'Continue'}</button></div></form>`;
   modal.scrollTop=0;
   const form=$('form',modal),msg=$('#form-error',form);
   $('h2',form).focus({preventScroll:true});
   if(step>=2)uploads();
   if(step===3){
     $('#suggest',form).onclick=()=>{if(busy)return;customised=false;recommend();renderDesign()};
     form.addEventListener('click',e=>{if(e.target.closest('[data-palette],[data-layout]'))customised=true})
   }
   if($('#discard',form))$('#discard',form).onclick=()=>{
     if(!confirm('Discard the saved text and selected images?'))return;
     done=true;storage?.removeItem(key);clear();modal.close();
   };
   form.oninput=event=>{
    readFields(form,p);
    const hint=$('[data-error="'+event.target.name+'"]',form);if(hint)hint.textContent='';
    clearTimeout(timer);timer=setTimeout(saveDraft,280);
   };
   form.addEventListener('focusout',e=>{const k=e.target.name;if(!k)return;const hint=$('[data-error="'+k+'"]',form);if(hint)hint.textContent=issues(p)[k]||''});
   if(step>1)$('#back',form).onclick=()=>{if(!busy){readFields(form,p);saveDraft();step--;show()}};
   form.onsubmit=async e=>{
     e.preventDefault();if(busy||done)return;
     readFields(form,p);saveDraft();msg.textContent='';
     const bad=Object.entries(issues(p)).filter(([k])=>(step===1?first:step===2?second:[]).includes(k));
     if(bad.length){for(const [k,v] of bad)$('[data-error="'+k+'"]',form).textContent=v;form.elements.namedItem(bad[0][0]).focus();return}
     if(step<3){if(step===2&&!customised)recommend();step++;show();return}
     if(!$('#consent').checked){msg.textContent='Confirm you have permission to share this work.';$('#consent').focus();return}
     const formData=new FormData();formData.append('data',JSON.stringify({...p,consent:true,images:[],cover:''}));
     formData.append('trap',form.elements.company.value);if(revisionToken)formData.append('revisionToken',revisionToken);
     for(const f of files)formData.append(f.key,f.blob,'upload.jpg');
     busy=true;$('#continue').disabled=true;$('#continue').textContent='Submitting…';
     modal.oncancel=e=>e.preventDefault();$('[data-close]',modal).disabled=true;
     try{
       const receipt=await request('/api/submit',formData);
       done=true;try{storage?.removeItem(key)}catch{}clear();
       const link=location.origin+'/#status/'+receipt.token;
       panel(`<span class="kicker">Yearbook Studio</span><h2>YOUR PAGE IS IN REVIEW.</h2><p>Your project has been submitted to the OpenAI Student Collective at MIT Manipal. Once approved, it will appear in The Builders’ Yearbook.</p>
       <p>Reference <strong>${esc(receipt.id)}</strong></p><p>Save this private link to check the decision or submit requested changes. Anyone with it can check the status.</p>
       <input readonly class="share-url" value="${esc(link)}" aria-label="Private status link">
       <div class="row"><button class="btn primary" id="save-link">Copy private link</button>${explore}</div>`);
       modal.scrollTop=0;$('#save-link').onclick=async()=>{try{await navigator.clipboard.writeText(link);$('#save-link').textContent='Copied'}catch{$('.share-url',modal).select()}};
     }catch(e){msg.textContent=e.message;msg.focus();$('#continue').disabled=false;$('#continue').textContent='Submit for Review'}
     finally{busy=false;modal.oncancel=null;$('[data-close]',modal).disabled=false}
   };
  }
  function recommend(){
    const asset=files.find(f=>f.key==='cover')||files[0];
    const pick=suggestion(p,asset?.sample,asset?.ratio);
    p.palette=pick.palette;p.layout=pick.layout
  }
  function renderDesign(){
    const area=$('#design-review',modal);if(!area)return;
    area.innerHTML=design(p);liveDesign(area,p)
  }
  function uploads(){
    const error=$('#file-error');
    function update(){
      p.cover=files.find(f=>f.key==='cover')?.url||'';p.images=files.filter(f=>f.key==='shot').map(f=>f.url);
      if(step===3){$('[data-cover-action]',modal).textContent=p.cover?'Replace cover':'Upload cover';if(!customised)recommend();renderDesign()}
      $('#thumbs').innerHTML=files.map((f,i)=>`<figure><img src="${esc(f.url)}" alt="${f.key==='cover'?'Cover':'Screenshot'} preview"><button class="round-button" type="button" aria-label="Remove image ${i+1}" data-remove="${i}">${icon('close')}</button></figure>`).join('');
      $$('[data-remove]').forEach(el=>el.onclick=()=>{if(busy)return;URL.revokeObjectURL(files.splice(+el.dataset.remove,1)[0].url);update()});
    }
    update();
    for(const input of $$('[data-upload]'))input.onchange=async()=>{
     if(busy)return;
     const selected=[...input.files],kind=input.dataset.upload;
     error.textContent='';busy=true;$('#continue').disabled=true;input.value='';
     try{
       if(kind==='shot'&&selected.length+p.images.length>4)throw Error('Select up to four screenshots in total.');
       for(const file of selected){
         let sample,ratio;const blob=await compress(file,(data,aspect)=>{sample=data;ratio=aspect});
         if(!modal.open||!input.isConnected)return;
         if(kind==='cover'){const old=files.find(f=>f.key==='cover');if(old){URL.revokeObjectURL(old.url);files=files.filter(f=>f!==old)}}
         files.push({key:kind,blob,sample,ratio,url:URL.createObjectURL(blob)});p.fallback=false;
         update();
       }
     }catch(e){error.textContent=e.message}finally{busy=false;if(input.isConnected)$('#continue').disabled=false}
    };
  }
  show();
 }
}
