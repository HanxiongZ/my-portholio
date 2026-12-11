import http from 'node:http';
import {stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('./dist/',import.meta.url)));
const publicRoot=resolve(fileURLToPath(new URL('../../public/',import.meta.url)));
const home=process.argv.includes('--current')?'/current-desk/index.html':'/index.html';
const port=Number(process.env.PORT??4175);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.json':'application/json','.glb':'model/gltf-binary','.pdf':'application/pdf','.mp4':'video/mp4','.webm':'video/webm','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'};
http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  let file=resolve(root,'.'+(pathname==='/'?home:pathname)),info;
  if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  try{info=await stat(file);if(info.isDirectory()){file=resolve(file,'index.html');info=await stat(file);}}
  catch{
   if(pathname.startsWith('/portfolio/')&&!extname(pathname))file=resolve(root,'portfolio/index.html');
   else if(/^\/(images|fonts)\//.test(pathname)){file=resolve(publicRoot,'.'+pathname);if(!file.startsWith(publicRoot+sep))throw Error('Invalid asset path');}
   else throw Error('Not found');
   info=await stat(file);
  }
  let start=0,end=info.size-1,status=200;const headers={'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Accept-Ranges':'bytes'};
  if(req.headers.range){const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!range)throw Error('Invalid range');start=range[1]?Number(range[1]):Math.max(0,info.size-Number(range[2]));end=range[1]&&range[2]?Math.min(Number(range[2]),end):end;if(start>end||start>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return;}status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;}
  headers['Content-Length']=end-start+1;res.writeHead(status,headers);if(req.method==='HEAD'){res.end();return;}const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 }catch{if(!res.headersSent){res.writeHead(404);res.end('Not found');}else res.destroy();}
}).listen(port,'127.0.0.1',()=>console.log(`Local: http://127.0.0.1:${port}/`));
