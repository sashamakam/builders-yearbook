import {environment} from './local.mjs';
import {createServer} from 'node:http';
import {statSync} from 'node:fs';
import {Readable} from 'node:stream';
const env=environment('.local');
const portFlag=process.argv.indexOf('--port');
const port=Number(portFlag>=0?process.argv[portFlag+1]:process.env.PORT||4396);
createServer(async(req,res)=>{
 try {
  // The managed preview forwards the browser's loopback Host on its own port.
  if(!/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(req.headers.host||''))return res.writeHead(403).end();
  const origin='http://'+req.headers.host;
  const headers=new Headers(req.headers);
  for(const k of [...headers.keys()])if(k.startsWith('oai-')||k.startsWith('cf-'))headers.delete(k);
  headers.set('cf-connecting-ip',req.socket.remoteAddress);
  const worker=(await import('../dist/server/index.js?'+statSync('dist/server/index.js').mtimeMs)).default;
  const request=new Request(new URL(req.url,origin),{headers,method:req.method,...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})});
  const result=await worker.fetch(request,env);
  res.writeHead(result.status,Object.fromEntries(result.headers));
  if(result.body)Readable.fromWeb(result.body).pipe(res);else res.end();
 }catch(e){console.error(e.message);res.writeHead(500).end()}
}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port+'/'));
