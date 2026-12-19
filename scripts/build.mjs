import {galleryData,codec} from "./build-site-media.mjs";
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir,rmSync,cpSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const text=f=>read(f,'utf8');
const gallery=galleryData();
const media=codec()+'\nconst photoSources='+JSON.stringify(gallery.paths)+',photoBytes='+JSON.stringify(gallery.data)+';\n';
const bundle=['public/catalogue.js','server/projects.js','server/gallery.js','server/seed.js','server/worker.js']
 .map(f=>text(f).replace(/^export (?!default)/gm,'')).join('\n');
const constants=Object.entries({PAGE:'server/index.html',ADMIN_HTML:'server/admin.html',ADMIN_JS:'server/admin.js'})
 .map(([key,f])=>'const '+key+'='+JSON.stringify(text(f))+';').join('\n');
rmSync('dist',{recursive:true,force:true});
mkdir('dist/server',{recursive:true});
cpSync('public','dist/client',{recursive:true});
cpSync('.openai','dist/.openai',{recursive:true});
cpSync('drizzle','dist/.openai/drizzle',{recursive:true});
write('dist/server/index.js',media+constants+'\n'+bundle);
execFileSync(process.execPath,['--check','dist/server/index.js']);
console.log('Built the 2026 yearbook Worker, migrations and client assets.');
