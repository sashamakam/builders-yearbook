export const edition=2026;
export const categories=['AI & Machine Learning','Games & Interactive Experiences','Education & Learning','Productivity & Developer Tools','Creative Arts & Media','Hardware & IoT','Social Impact','Everyday Innovations'];
export const palettes=[
 ['Midnight Indigo','#171c46','#b7baff','#7775fc'],
 ['Aurora Blue','#0a274d','#9edcff','#338cff'],
 ['Lavender Mist','#31214e','#e1c6ff','#ac7bf0'],
 ['Deep Teal','#093538','#98ece0','#23b2b3'],
 ['Rose Nebula','#431f37','#ffcaeb','#e27fa7'],
 ['Amber Eclipse','#402720','#ffdaa4','#e19b4d']
];
export const layouts=['Art on the left','Art on the right','Full-page visual'];
export const stages=['Experiment','Prototype','In progress','Launched'];
export const workshops=['Build with Codex','AI Newsroom','Hands-On ML with Codex','Study with ChatGPT','Studio Session','Independent Project','Other','Not Applicable'];
export const limits={name:80,builder:160,tagline:130,description:1600,tech:240,tags:200,url:800,github:800,demo:800,ai:800,challenge:800,learned:800,future:800,note:1000,problem:800,workings:800};
export const required=['builder','name','tagline','description'];
export const notes={problem:'The problem',workings:'How it works',tech:'Technologies',tags:'Tags',ai:'How AI was used',challenge:'The challenge',learned:'What we learned',future:'What comes next',note:'Project notes',status:'Status',workshop:'Workshop or session',origin:'Source'};
export function validLink(value,github=false) {
 try {
   const u=new URL(value);
   return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&!/[\s\\]/.test(value)
     &&u.hostname.includes('.')&&(!github||(['github.com','www.github.com'].includes(u.hostname)&&/^\/[^/]+\/[^/]+/.test(u.pathname)));
 } catch {return false}
}
export function arrange(items,order) {
 return items.sort((a,b)=>order.indexOf(a.chapter)-order.indexOf(b.chapter)||a.position-b.position||a.id.localeCompare(b.id));
}
export function contents(items,order) {
 return order.map(chapter=>({chapter,first:items.findIndex(p=>p.chapter===chapter),count:items.filter(p=>p.chapter===chapter).length}))
 .filter(c=>c.count).map((c,i)=>({...c,number:i+1,page:c.first*2+3}));
}
export function selectProjects(items,search,selected,sort) {
 const words=search.toLowerCase().trim().split(/\s+/);
 const shown=items.filter(p=>{
   if(selected.size&&!selected.has(p.chapter))return false;
   const hay=[p.name,p.builder,p.tagline,p.description,p.note,p.kind,p.tech,p.tags,p.workshop,categories[p.chapter]].join(' ').toLowerCase();
   return words.every(w=>hay.includes(w));
 });
 if(sort==='title')shown.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'}));
 if(sort==='recent')shown.sort((a,b)=>b.published-a.published);
 return shown;
}
export function surprise(items,avoid) {
 const options=items.length>1?items.filter(p=>p.id!==avoid):items;
 return options[Math.floor(Math.random()*options.length)];
}
export function source(p) {
 return p.artwork||(!p.fallback&&(p.cover||p.images?.[0]))||'/assets/chapters/'+p.chapter+'.svg';
}
export function whenOpen(settings) {
 return settings.open&&(!settings.deadline||settings.deadline>Date.now());
}
export function issues(p) {
 const errors={};
 for(const k of required)if(!String(p[k]??'').trim()) errors[k]='Please complete this field.';
 for(const [k,n] of Object.entries(limits))if(p[k]?.length>n) errors[k]='Keep this under '+(n+1)+' characters.';
 if(!Number.isInteger(p.chapter)||!categories[p.chapter])errors.chapter='Choose a chapter.';
 if(!stages.includes(p.status))errors.status='Choose a status.';
 for(const k of ['url','github','demo'])if(p[k]&&!validLink(p[k],k==='github'))errors[k]=k==='github'?'Use a GitHub repository URL.':'Use a full http or https link.';
 return errors;
}
