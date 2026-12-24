import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const conf=JSON.parse(await readFile(new URL('./vercel.json',import.meta.url),'utf8'));
const securityHeaders=Object.fromEntries(conf.headers[0].headers.filter(x=>x.key!=='Strict-Transport-Security').map(x=>[x.key,x.value.replace('; upgrade-insecure-requests','')]));
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
createServer(async (req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname==='/admin'?'/admin.html':pathname));
    if(!file.startsWith(root.endsWith(path.sep)?root:root+path.sep)){res.writeHead(403);return res.end('Forbidden')}
    if(!(await stat(file)).isFile())throw Error('Not found');
    res.writeHead(200,{...securityHeaders,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    createReadStream(file).pipe(res)
  }catch{res.writeHead(404);res.end('Not found')}
}).listen(process.env.PORT||3000,'127.0.0.1',()=>console.log('RealtyMetriq: http://127.0.0.1:'+(process.env.PORT||3000)));

