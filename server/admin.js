import {$,$$,esc,icon,request,options,detail} from '/common.js';
import {categories,whenOpen,issues} from '/catalogue.js';
import {fields,readFields,design,liveDesign,compress} from '/studio.js';

const tabs=['Overview','Pending Review','Published Projects','Rejected Submissions','Changes Requested','Unpublished','Categories and Chapters','Memories','Website Settings'];
const states=['','pending','published','rejected','changes','unpublished'];
const actions={pending:[['published','Approve and publish'],['changes','Request changes'],['rejected','Reject']],changes:[['pending','Return to review'],['rejected','Reject']],rejected:[['pending','Reopen for review']],published:[['unpublished','Unpublish']],unpublished:[['published','Restore']]};
const view=$('#view'),modal=$('#review'),message=$('#message');
const format=t=>t?new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':'';
const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const duplicate=p=>data.projects.filter(q=>q.id!==p.id&&(
 normalize(q.name)===normalize(p.name)||
 [p.github,p.url,p.demo].some(l=>l&&[q.github,q.url,q.demo].some(other=>other&&l.toLowerCase().replace(/\/$/,'')===other.toLowerCase().replace(/\/$/,'')))));
let data,tab=0,search='',filter='',busy=false;
const published=()=>data.projects.filter(p=>p.state==='published');
const count=state=>data.projects.filter(p=>p.state===state).length;
const eventLog=(list)=>list.length?`<ol class="history">${list.map(e=>`<li><strong>${esc(e.event)}</strong> · ${esc(e.entry)}<small>${format(e.stamp)} · ${e.actor==='Student'?'Builder':'Co-lead '+esc(e.actor.slice(-6))}</small>${e.detail?`<p>${esc(e.detail)}</p>`:''}</li>`).join('')}</ol>`:'<p class="muted">No activity yet.</p>';
async function load(note=''){
 message.textContent=note||'Loading…';
 try{data=await request('/api/admin');render();message.textContent=note}
 catch(e){data=null;modal.close();view.replaceChildren();message.textContent=e.message}
}
async function save(path,payload,done){
 if(busy)return;
 busy=true;
 const output=modal.open?$('#error',modal):message;
 output.textContent='Saving…';
 try{await request('/api/admin/'+path,payload);modal.close();await load(done)}
 catch(e){output.textContent=e.message;output.scrollIntoView({block:'nearest'})}
 finally{busy=false}
}
function go(index){
 tab=index;filter=search='';render();message.textContent='';$('#title').focus();scrollTo({top:0,behavior:'instant'});
}
function render(){
 $('#title').textContent=tabs[tab];
 $('#tabs').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" ${tab===i?'aria-current="page"':''}>${t} ${states[i]?`<small>${count(states[i])}</small>`:''}</button>`).join('');
 if(tab===0)overview();
 else if(tab<6)collection();
 else if(tab===6)chapters();
 else if(tab===7)photos();
 else settings();
}
function overview(){
 const submitted=data.projects.filter(p=>p.student);
 const metrics=[['Published projects',published().length,2],['Pending review',count('pending'),1],['Approved submissions',submitted.filter(p=>p.published).length,2],['Rejected',count('rejected'),3],['Changes requested',count('changes'),4],['Unpublished',count('unpublished'),5],['Submissions received',submitted.length,1]];
 view.innerHTML=`<div class="metrics">${metrics.map(([title,n,i])=>`<button data-tab="${i}"><strong>${n}</strong>${title}</button>`).join('')}</div>
 <div class="admin-row"><span>Submissions are ${whenOpen(data.settings)?'open':'closed'}. ${data.settings.deadline?'Deadline '+format(data.settings.deadline):''}</span><button class="link" data-tab="8">Settings</button></div>
 <h2>Moderation history</h2>${eventLog(data.journal)}`;
}
function collection(){
 view.innerHTML=`<div class="fields"><input type="search" class="control" aria-label="Search projects" id="find" placeholder="Search names, builders or text" value="${esc(search)}">
 <label class="picker"><select aria-label="Filter by chapter" id="chapter"><option value="">All chapters</option>${options(categories,filter===''?null:+filter)}</select>${icon('down')}</label></div>
 <div id="items"></div>`;
 const update=()=>{
   search=$('#find').value;filter=$('#chapter').value;
   const list=data.projects.filter(p=>p.state===states[tab]&&(!filter||p.chapter===+filter)&&[p.name,p.builder,p.description,p.tech,p.id,p.status].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
   if(tab!==2)list.sort((a,b)=>b.updated-a.updated);
   $('#items').innerHTML=list.map(p=>`<div class="admin-row">
    <div><small>${esc(categories[p.chapter])} · ${p.student?format(p.submitted):'Original edition'}</small><h3>${esc(p.name)}</h3><p>${esc(p.builder)}</p>
    ${duplicate(p).length?'<small class="warning">Possible duplicate</small>':''}</div>
    <button class="btn" data-id="${esc(p.id)}">${tab===1?'Review':'Manage'}</button></div>`).join('')||'<p class="muted">No matching projects.</p>';
 };
 $('#find').oninput=$('#chapter').onchange=update;update();
}
function review(id){
 const p=structuredClone(data.projects.find(q=>q.id===id));
 const same=duplicate(p);
 modal.innerHTML=`<button type="button" data-close class="round-button x" aria-label="Close review">${icon('close')}</button>
 <div class="panel">${same.length?`<p class="warning">Check for duplicates with ${same.map(q=>esc(q.name+' by '+q.builder+' ('+q.state+')')).join(', ')}.</p>`:''}
 ${detail(p)}<p>${p.consent?'Display consent recorded '+format(p.consent):'Original 2026 project'} · ${esc(p.id)}</p>
 <h2>Edit page</h2><form id="editor" novalidate><div class="fields">${fields(p,undefined,!!p.artwork)}
 <label class="field full"><span>Position within chapter · lower numbers appear first</span><input type="number" id="position" min="0" max="99999999" step="1" required value="${p.position}"></label></div>
 <div id="art-choice">${design(p)}</div>
 <h2>Review</h2><label class="field"><span>Private moderation note</span><textarea id="private" maxlength="2000" rows="3"></textarea></label>
 ${['pending','changes'].includes(p.state)?`<label class="field"><span>Changes for the builder · visible through their private status link</span><textarea id="feedback" maxlength="1000" rows="3">${esc(p.feedback)}</textarea></label>`:''}
 <p class="error" role="alert" id="error"></p><div class="row save-row"><button class="btn" type="button" data-state="${p.state}">Save edits</button>
 ${actions[p.state].map(([state,label])=>`<button type="button" class="btn ${state==='published'?'primary':''}" data-state="${state}">${label}</button>`).join('')}</div>
 </form><h3>History</h3>${eventLog(data.journal.filter(e=>e.entry===p.id))}</div>`;
 modal.showModal();modal.scrollTop=0;
 const form=$('#editor'),paint=liveDesign($('#art-choice'),p,Math.max(1,published().findIndex(q=>q.id===p.id)+1));
 form.onsubmit=e=>e.preventDefault();
 form.oninput=e=>{if(e.target.name){readFields(form,p);paint()}};
 $$('[data-state]',form).forEach(button=>button.onclick=()=>{
   readFields(form,p);const state=button.dataset.state,feedback=$('#feedback')?.value||'';
   const errors=issues(p);if(p.artwork&&!p.status)delete errors.status;
   if(Object.keys(errors).length){$('#error').textContent=Object.values(errors)[0];form.elements.namedItem(Object.keys(errors)[0])?.focus();return}
   if(!$('#position').reportValidity())return;
   if(state==='changes'&&!feedback.trim()){$('#error').textContent='Tell the builder what needs to change.';return}
   if((state!==p.state||state==='published')&&!confirm(button.textContent+' for “'+p.name+'”?'+(state==='published'?' This makes the page public.':'')))return;
   save('edit',{id:p.id,data:p,state,revision:p.revision,position:Number($('#position').value),note:$('#private').value,feedback},'Project saved.');
 });
}
function chapters(){
 const config=structuredClone(data.settings);
 view.innerHTML='<p>Use Up and Down to move a chapter. Select a project to change its position or chapter.</p><div id="order"></div><button class="btn primary" id="apply">Save chapter order</button>';
 const paint=()=>{
   $('#order').innerHTML=config.order.map((c,i)=>{
     const items=published().filter(p=>p.chapter===c);
     return `<div class="admin-row"><div><h3>${esc(categories[c])}</h3><small>${items.length} published</small></div>
     <div class="tools"><button class="btn" data-move="${i}" data-d="-1" ${!i?'disabled':''}>Up</button><button class="btn" data-move="${i}" data-d="1" ${i===config.order.length-1?'disabled':''}>Down</button></div></div>
     <div class="positions-list">${items.map(p=>`<button data-id="${esc(p.id)}">${p.position} · ${esc(p.name)}</button>`).join('')}</div>`;
   }).join('');
   $$('[data-move]').forEach(b=>b.onclick=()=>{
     const i=Number(b.dataset.move),j=i+Number(b.dataset.d);[config.order[i],config.order[j]]=[config.order[j],config.order[i]];paint()
   });
 };
 paint();$('#apply').onclick=()=>save('settings',config,'Chapter order updated.');
}
function settings(){
 const s=data.settings;
 view.innerHTML=`<form id="settings">
 <label class="check"><input id="open" type="checkbox" ${s.open?'checked':''}>Accept projects for the 2026 yearbook</label>
 <label class="field"><span>Deadline in India (IST) · leave empty for no deadline</span><input id="deadline" type="datetime-local" value="${s.deadline?new Date(s.deadline+19800000).toISOString().slice(0,16):''}"></label>
 <button class="btn primary">Save settings</button></form>`;
 $('#settings').onsubmit=e=>{
  e.preventDefault();
  const date=$('#deadline').value,change={...s,open:$('#open').checked,deadline:date?Date.parse(date+':00+05:30'):0};
  if(whenOpen(s)&&!whenOpen(change)&&!confirm('Close submissions now?'))return;
  save('settings',change,'Submission settings updated.');
 };
}
function photos(){
 view.innerHTML=`<form id="new-photo" class="fields"><label class="field"><span>New workshop photograph</span><input type="file" id="upload" accept="image/jpeg,image/png,image/webp" required></label><label class="field"><span>Caption and alt text</span><input id="alt" required maxlength="250"></label><button class="btn">Publish photograph</button></form>
 <div class="photo-admin">${data.photos.map(p=>`<form class="manage-photo" data-photo="${esc(p.id)}"><img loading="lazy" src="${esc(p.src)}" alt="${esc(p.alt)}">
 <label class="field"><span>Caption</span><textarea name="alt" maxlength="250" required>${esc(p.alt)}</textarea></label>
 <label class="field"><span>Position</span><input type="number" name="position" value="${p.position}" min="0" required></label><label class="check"><input type="checkbox" name="visible" ${p.visible?'checked':''}>Visible in Memories</label>
 <button class="btn">Save photo</button></form>`).join('')}</div>`;
 $('#new-photo').onsubmit=async e=>{
  e.preventDefault();if(!confirm('Publish this photograph in Memories?'))return;
  try{const form=new FormData();form.append('data',JSON.stringify({alt:$('#alt').value}));form.append('cover',await compress($('#upload').files[0]),'photo.jpg');await save('photo',form,'Workshop photograph added.')}
  catch(err){message.textContent=err.message}
 };
 $$('.manage-photo').forEach(form=>form.onsubmit=e=>{
  e.preventDefault();const photo=data.photos.find(p=>p.id===form.dataset.photo),f=form.elements;
  if(photo.visible&&!f.visible.checked&&!confirm('Hide this photograph?'))return;
  save('memory',{...photo,alt:f.alt.value,position:Number(f.position.value),visible:Number(f.visible.checked)},'Photograph saved.');
 });
}
function exportCSV(){
 if(!data)return;
 const fields=['id','name','builder','state','chapter','tagline','description','tech','tags','status','workshop','url','github','demo','ai','challenge','learned','future','problem','workings','note','origin','cover','images','artwork','video','position','palette','layout','submitted','published','updated','consent'];
 const csv=v=>{
   const raw=String(v??'');
   return '"'+(/^[\s]*[=\-+@]/.test(raw)?"'":'')+raw.replaceAll('"','""')+'"';
 };
 const rows=data.projects.map(p=>fields.map(k=>csv(k==='chapter'?categories[p.chapter]:['published','updated','submitted','consent'].includes(k)?format(p[k]):p[k])).join(','));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+[fields.join(','),...rows].join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='builders-2026-private.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
document.addEventListener('click',e=>{
 if(!data||busy)return;
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-tab'))go(Number(b.dataset.tab));
 if(b.dataset.id)review(b.dataset.id);
 if(b.hasAttribute('data-close'))modal.close();
});
$('#export').onclick=exportCSV;
$('#refresh').onclick=()=>load();
modal.onclose=()=>modal.replaceChildren();
load();
