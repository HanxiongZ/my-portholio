import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const ffmpeg = '/opt/homebrew/bin/ffmpeg';
const assetDirectory = resolve(root, 'dist/current-desk/assets');
const windowSources = resolve(root, 'cv-focus/window-assets');

export async function mergeRenderPatch(room, patch, output, width, height, feather, [x,y]=[0,0]) {
 const header = await readFile(patch);
 const patchWidth = header.readUInt32BE(16), patchHeight = header.readUInt32BE(20);
 const edges = [x>0?`X-${x}`:null,y>0?`Y-${y}`:null,
  `${x+patchWidth}-X`,y+patchHeight<height?`${y+patchHeight}-Y`:null].filter(Boolean);
 const closest = edges.reduce((min,edge)=>`min(${min},${edge})`);
 const mix = `A+(B-A)*clip((${closest})/${feather},0,1)`;
 execFileSync(ffmpeg, [
  '-hide_banner','-loglevel','error','-y','-i',room,'-i',patch,
  '-filter_complex',`[0:v]format=gbrp[room];[1:v]format=gbrp,pad=${width}:${height}:${x}:${y}[patch];[room][patch]blend=all_expr='${mix}'[out]`,
  '-map','[out]',...(output.endsWith('.jpg')?['-q:v','2']:[]),'-frames:v','1',output
 ]);
}

export async function buildWindowStills(directory = assetDirectory) {
 for (const lighting of ['noon','night-on','night-off']) {
  const patch = resolve(windowSources, lighting+'.png');
  const wall = resolve(windowSources, 'wall-'+lighting+'.png');
  const finishedNight = lighting==='night-on';
  const sources = finishedNight?[]:[patch,wall];
  const timestamps = await Promise.all(sources.map(file=>stat(file).then(info=>info.mtimeMs)));
  for (const name of [lighting, lighting+'-archive']) {
   const original = resolve(directory,name+'.jpg'), output = resolve(directory,name+'-vista.jpg');
   const [inputInfo, outputInfo] = await Promise.all([stat(original),stat(output).catch(()=>null)]);
   if(!outputInfo || outputInfo.mtimeMs < Math.max(inputInfo.mtimeMs,...timestamps)) {
    if(finishedNight){
     await copyFile(original,output);
     continue;
    }
    const scratch=await mkdtemp(resolve(tmpdir(),'desk-wall-'));
    try{
     const withWindow=resolve(scratch,'room.png');
     await mergeRenderPatch(original,patch,withWindow,1440,810,28);
     await mergeRenderPatch(withWindow,wall,output,1440,810,26,[270,0]);
    }finally{
     await rm(scratch,{recursive:true,force:true});
    }
   }
  }
 }
}

async function buildWindowMotion(patches, originalFrames, staging) {
 await buildWindowStills();
 const positions=await readFile(resolve(patches,'motion-patches.json'),'utf8')
  .then(JSON.parse).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
 for(const prefix of ['cv','card']){
  const manifest = prefix==='cv'?'camera-path.json':'card-camera-path.json';
  const work = resolve(staging,prefix,'render');
  const media = resolve(staging,prefix,'assets');
  const frames = resolve(work,'frames');
  await mkdir(frames,{recursive:true});
  await mkdir(media,{recursive:true});
  await copyFile(resolve(assetDirectory,manifest),resolve(media,manifest));
  const path = JSON.parse(await readFile(resolve(media,manifest),'utf8'));
  await Promise.all([
   copyFile(resolve(assetDirectory,'noon-vista.jpg'),resolve(media,'noon.jpg')),
   copyFile(resolve(assetDirectory,path.reading.file),resolve(media,path.reading.file)),
  ]);
  const originals = resolve(originalFrames,prefix,'render','frames');
  const patchFolder = resolve(patches,prefix);
  const available = positions?null:new Set(await readdir(patchFolder));
  for(const frame of (await readdir(originals)).filter(file=>/^\d{4}\.png$/.test(file))){
   const source = resolve(originals,frame), patch = resolve(patchFolder,frame);
   const target = resolve(frames,frame);
   if(positions?.[prefix]?.[frame])await mergeRenderPatch(source,patch,target,1920,1080,28,positions[prefix][frame]);
   else if(!positions&&frame!=='0000.png'&&available.has(frame))await mergeRenderPatch(source,patch,target,1920,1080,36);
   else await copyFile(source,target);
  }
  execFileSync(process.execPath,[resolve(root,'encode-cv-cinematic.mjs'),'--current','--full-resolution',...(prefix==='card'?['--card']:[])],{
   env:{...process.env,DESK_CURRENT_FRAMES:work,DESK_CURRENT_ASSETS:media},stdio:'inherit',
  });
  for(const direction of ['in','out']) {
   await copyFile(resolve(media,`${prefix}-${direction}.mp4`),resolve(assetDirectory,`${prefix}-vista-${direction}.mp4`));
  }
 }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [patches,originalFrames,staging] = process.argv.slice(2);
 if(!patches||!originalFrames||!staging)throw Error('Expected render patch directory, accepted camera frames and staging directory');
 await buildWindowMotion(patches,originalFrames,staging);
}
