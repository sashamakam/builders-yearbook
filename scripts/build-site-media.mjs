import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSync} from 'esbuild';

// All bundled photos stay in server code, outside the public asset binding.
// Never ship a second copy of the same JPEG.
export function galleryData(){
 const paths={},data={};
 for(const folder of ['workshops','spiral-screens']){
   const dir='server/photographs/'+folder;
   if (!existsSync(dir)) continue;
   for(const file of readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort()){
     const bytes=readFileSync(dir+'/'+file);
     const hash=createHash('sha256').update(bytes).digest('hex');
     paths['/assets/'+folder+'/'+file]=hash;
     data[hash]??=bytes.toString('base64');
   }
 }
 return {paths,data};
}

export function codec(){
 // jpeg-js's CommonJS encoder calls Buffer.from on an array of bytes.
 // Supply only the byte-array adapter, scoped inside the codec bundle.
 return buildSync({entryPoints:['server/image-codec.js'],bundle:true,platform:'browser',
   format:'iife',globalName:'imageCodec',write:false,minify:true,legalComments:'inline',
   define:{Buffer:'ByteBuffer'},banner:{js:'/* '+readFileSync('node_modules/jpeg-js/LICENSE','utf8')+' */\nconst ByteBuffer={from:bytes=>new Uint8Array(bytes)};'}
 }).outputFiles[0].text;
}
