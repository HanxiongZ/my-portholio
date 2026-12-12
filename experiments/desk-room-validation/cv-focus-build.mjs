import {build} from 'esbuild';
import {readFile,writeFile,copyFile,cp,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {buildWindowStills} from './window-assets.mjs';
import {fileURLToPath} from 'node:url';
import {encodeFinalMotion} from './encode-motion-60fps.mjs';
import {CV_ENTRY_VIDEO,FINAL_MOTION_FPS,finalMotionFile} from './cv-focus/final-motion-video.js';
const current=process.argv.includes('--current');
const publishedAssets=process.argv.includes('--published-assets');
if(publishedAssets&&!current)throw Error('--published-assets requires --current');
const route=current?'/current-desk/':'/cv-focus/';
const root=new URL('./',import.meta.url),out=new URL('./dist'+route,root);
const projectRoutes=JSON.parse(await readFile(new URL('../../src/portfolio-project-routes.json',root),'utf8'));
const finalStills=[],finalMotion=[],stickerDetail=[],wallPhotoDetail=[],paperDetail=[];
const periods=['morning','noon','evening','night-on'];
await mkdir(out,{recursive:true});
await mkdir(new URL('./gallery-assets/',out),{recursive:true});
if(publishedAssets){
 const published=new URL('../../public/current-desk/',root);
 await Promise.all(['assets','gallery-assets'].map(folder=>
  cp(new URL(folder,published),new URL(folder,out),{recursive:true})
 ));
 await copyFile(new URL('./style.css',root),new URL('./dist/style.css',root));
}
let galleryBytes=0;
const selectedCovers=['coloros.webp','volvo.jpg','inside.jpg','thesis.jpg'];
const figmaGalleryAssets=['coact-figma.jpg','navbar.svg','project-arrow.svg','coact-figma-revised.webp','project-arrow-revised.svg'];
for(const name of ['coact.jpg','coloros.webp','volvo.jpg','inside.jpg','thesis.jpg',...(current?['obfuscation.jpg']:[])]){
 const input=new URL('./dist/assets/'+name,root),output=new URL('./gallery-assets/'+name.replace(/\.[^.]+$/,'.jpg'),out);
 if(!publishedAssets){
  const [original,thumbnail]=await Promise.all([stat(input),stat(output).catch(()=>null)]);
  if(!thumbnail||thumbnail.mtimeMs<original.mtimeMs)execFileSync('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input.pathname,'-vf','scale=320:180:force_original_aspect_ratio=increase,crop=320:180','-frames:v','1','-q:v','4',output.pathname]);
 }
 galleryBytes+=(await stat(output)).size;
}
if(current){
 await Promise.all(figmaGalleryAssets.map(name=>copyFile(new URL('./cv-focus/gallery-assets/'+name,root),new URL('./gallery-assets/'+name,out))));
}
if(current&&!publishedAssets){
 for(const name of selectedCovers){
  const input=new URL('./dist/assets/'+name,root),output=new URL('./gallery-assets/wide-'+name.replace(/\.[^.]+$/,'.jpg'),out);
  const [original,cover]=await Promise.all([stat(input),stat(output).catch(()=>null)]);
  if(!cover||cover.mtimeMs<original.mtimeMs)execFileSync('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input.pathname,'-vf','scale=1160:-2:flags=lanczos','-frames:v','1','-q:v','3',output.pathname]);
 }
 await mkdir(new URL('./assets/',out),{recursive:true});
 await Promise.all([
  copyFile(new URL('./cv/generated/Hanxiong-Zhang-CV-2026.pdf',root),new URL('./assets/Hanx_CV_2026.pdf',out)),
  copyFile(new URL('./cv/generated/resume-links.json',root),new URL('./assets/resume-links.json',out)),
  ...['noon','night-on','night-off','reading'].map(key=>{const name='cv-download-hover-'+key+'.png';return copyFile(new URL('./cv/generated/'+name,root),new URL('./assets/'+name,out));})
 ]);
 const source=new URL('../../blender/lighting-review/noon.png',root);
 execFileSync('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',source.pathname,'-q:v','2','-frames:v','1',new URL('./assets/noon.jpg',out).pathname]);
 await buildWindowStills(fileURLToPath(new URL('./assets/',out)));
}
for(const [label,width,height]of current?[]:[['resume',1024,1707],['contact',768,512]]){
 const input=new URL(`./dist/assets/paper-${label}-noon.png`,root),output=new URL(`./assets/paper-${label}-noon-home.png`,out);
 const [original,thumbnail]=await Promise.all([stat(input),stat(output).catch(()=>null)]);
 if(!thumbnail||thumbnail.mtimeMs<original.mtimeMs){await mkdir(new URL('./assets/',out),{recursive:true});execFileSync('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input.pathname,'-vf',`scale=${width}:${height}:flags=lanczos`,'-frames:v','1',output.pathname]);}
}
const manifest=await readFile(new URL('./assets/camera-path.json',out),'utf8');const m=JSON.parse(manifest);
const required=['cv-reading.png','cv-in.mp4','cv-out.mp4'];
if(publishedAssets){
 required.push('desk-room.glb','Hanx_CV_2026.pdf','resume-links.json');
 await Promise.all(selectedCovers.map(name=>
  stat(new URL('./gallery-assets/wide-'+name.replace(/\.[^.]+$/,'.jpg'),out))
 ));
}
if(current){
 required.push('scene.json');
 required.push('card-camera-path.json','card-reading.png','card-in.mp4','card-out.mp4');
 required.push(...['cv','card'].flatMap(name=>['in','out'].map(direction=>`${name}-vista-${direction}.mp4`)));
 if(process.argv.includes('--timing-review')){
  required.push(...['camera-path.json','card-camera-path.json','cv-in.mp4','cv-out.mp4','card-in.mp4','card-out.mp4'].map(name=>'timing-review/'+name));
 }
 required.push('night-on.jpg','night-off.jpg');
 required.push(...['noon','night-on','night-off','reading'].map(key=>'cv-download-hover-'+key+'.png'));
 for(const key of ['noon','night-on','night-off']){
  required.push(key+'-archive.jpg',key+'-contact.jpg',key+'-swap-archive.mp4',key+'-swap-selected.mp4',key+'-vista.jpg',key+'-archive-vista.jpg');
 }
}
if(current){
 for(const key of periods){
  const dir=`final/${key}/`;
  const stills=['selected.jpg','archive.jpg'];
  const motion=['cv-reading.png','card-reading.png','cv-in.mp4','cv-out.mp4',
   'card-in.mp4','card-out.mp4','swap-archive.mp4','swap-selected.mp4','contact.jpg',
   'ink-home.png','ink-reading.png','ink.json'];
  const complete=async files=>(await Promise.all(files.map(file=>
   stat(new URL('./assets/'+dir+file,out)).then(info=>info.size>0,()=>false)))).every(Boolean);
  if(await complete(stills)){
   finalStills.push(key);required.push(...stills.map(file=>dir+file));
   const sharpPaper=['selected-paper.webp','archive-paper.webp'];
   if(await complete(sharpPaper)){
    paperDetail.push(key);required.push(...sharpPaper.map(file=>dir+file));
   }
   if(await complete(['stickers.png'])){
    const original=new URL('./assets/'+dir+'stickers.png',out),home=new URL('./assets/'+dir+'stickers-home.png',out);
    if(!publishedAssets){
     const [fullInfo,homeInfo]=await Promise.all([stat(original),stat(home).catch(()=>null)]);
     if(!homeInfo?.size||homeInfo.mtimeMs<fullInfo.mtimeMs){
      execFileSync('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',original.pathname,'-vf','scale=iw/2:ih/2:flags=lanczos','-frames:v','1','-compression_level','9',home.pathname]);
     }
    }
    stickerDetail.push(key);required.push(dir+'stickers.png',dir+'stickers-home.png');
   }
   if(await complete(['wall-photos.png'])){
    wallPhotoDetail.push(key);required.push(dir+'wall-photos.png');
   }
   if(await complete(motion)){
    finalMotion.push(key);required.push(...motion.map(file=>dir+file));
   }
  }
 }
}
if(publishedAssets){
 for(const [label,keys] of Object.entries({finalStills,finalMotion,stickerDetail,wallPhotoDetail,paperDetail})){
  const missing=periods.filter(key=>!keys.includes(key));
  if(missing.length)throw Error(`Missing prepared ${label} for: ${missing.join(', ')}`);
 }
 for(const key of finalMotion){
  for(const stem of ['cv-in','cv-out','card-in','card-out','swap-archive','swap-selected']){
   required.push(`final/${key}/${finalMotionFile(stem)}`);
  }
 }
}else if(finalMotion.length){
 const card=JSON.parse(await readFile(new URL('./assets/card-camera-path.json',out),'utf8'));
 required.push(...await encodeFinalMotion(new URL('./assets/',out),finalMotion,{cv:m.video,card:card.video}));
}
if(publishedAssets){
 for(const key of periods){
  for(const name of ['selected-vista.png','archive-vista.png',...['cv-in','cv-out','card-in','card-out'].map(finalMotionFile)]){
   required.push(`final/winter-${key}-${name}`);
  }
 }
}
const assets=await Promise.all(required.map(async file=>({file,bytes:(await stat(new URL('./assets/'+file,out))).size})));
function cvEntry(source){
 const changes=[
  ["import('./room-engine.js')","import('./cv-focus/engine.js')"],
  ["time:'auto',period:getLocalPeriod()",current?"time:document.body.dataset.startPeriod||'auto',period:document.body.dataset.startPeriod||getLocalPeriod()":"time:'noon',period:'noon'"],
  ['同一套 Blender 光影 + 平滑放大','Blender 成片 + 预渲染相机路径'],
  ["onReady(){state.ready=true;","onReady(){mountScreenWelcome($('#screen'));const computer=mountComputerPortfolio({screen:$('#screen'),projects,setSuspended:active=>state.engine?.setSuspended(active||panel.open),returnToDesk:backToRoom,captureRoom:()=>({time:state.time,period:state.period,lastDaytime,archived:stage.dataset.disk==='archive'}),restoreRoom:async room=>{state.time=room.time;lastDaytime=room.lastDaytime;await updateTime(room.time==='auto'?undefined:room.period);await state.engine?.restoreDisk?.(room.archived);}});window.addEventListener('desk:ready',computer.restore,{once:true});state.ready=true;"],
  ["  if(state.reading!=='resume'||panel.open)return;\n  const f=","  if(state.reading!=='resume'||panel.open)return;\n  if(state.engine?.scrollReading?.(pixels))return;\n  const f="],
  ['  event.preventDefault();scrollResume(event.deltaY*','  if(state.engine?.handleReadingWheel?.(event))return;\n  event.preventDefault();scrollResume(event.deltaY*']
 ];
 for(const [before,after]of changes){if(!source.includes(before))throw Error('CV entry integration no longer matches app.js: '+before);source=source.replace(before,after);}
 if(current)source="import {mountDeskDiscovery} from './cv-focus/desk-discovery.js';\n"+source
  .replace("screen:$('#screen'),projects,setSuspended","screen:$('#screen'),projects,archivedProjects:sideProjects,selectedWorks:true,setSuspended")
  .replace("window.addEventListener('desk:ready',computer.restore","mountDeskDiscovery(stage);window.addEventListener('desk:ready',computer.restore")
  .replace("createDeskClock($('#desk-clock'))","{getSnapshot:()=>null}");
 const computerModule=current?'computer-screen.js':'computer-portfolio.js';
 return "import {mountScreenWelcome} from './cv-focus/screen-welcome.js';\nimport {mountComputerPortfolio} from './cv-focus/"+computerModule+"';\n"+source+"\nwindow.addEventListener('desk:cvscroll',event=>{if(state.reading==='resume')state.readingProgress=event.detail.progress;});\nwindow.addEventListener('desk:cvloaderror',event=>{backToRoom();announce((event.detail?.surface==='contact'?'名片':'简历')+'暂时无法打开，请稍后重试');});\n";
}
await build({absWorkingDir:fileURLToPath(root),entryPoints:[fileURLToPath(new URL('./app.js',root))],bundle:true,splitting:true,format:'esm',minify:true,outdir:fileURLToPath(out),target:'es2022',chunkNames:'chunks/[name]-[hash]',define:{__DESK_ROUTE__:JSON.stringify(route)},plugins:[{name:'isolated-cv-entry',setup(b){b.onLoad({filter:/[\\/]desk-room-validation[\\/]app\.js$/},async args=>({loader:'js',resolveDir:fileURLToPath(root),contents:cvEntry(await readFile(args.path,'utf8'))}));}}]});
const styles=await Promise.all(['cv-focus/style.css','cv-focus/screen-welcome.css','cv-focus/computer-portfolio.css',...(current?['cv-focus/selected-works.css','cv-focus/selected-works-typography.css']:[])].map(file=>readFile(new URL(file,root),'utf8')));
await writeFile(new URL('./style.css',out),styles.join('\n'));
const versionHash=createHash('sha256').update(await readFile(new URL('./app.js',out))).update(await readFile(new URL('./style.css',out))).update(manifest).update(JSON.stringify(assets));
if(current){
 const galleryAssets=await Promise.all(figmaGalleryAssets.map(name=>readFile(new URL('./gallery-assets/'+name,out))));
 for(const asset of galleryAssets)versionHash.update(asset);
}
const version=versionHash.digest('hex').slice(0,12);
let html=await readFile(new URL('./index.html',root),'utf8');
html=html.replace('<head>',`<head><base href="${current?route:'/'}">`).replace('<title>Hanxiong — A room for ideas</title>',current?'<title>Hanxiong — Current desk</title>':'<title>CV focus — Blender camera study</title>').replace('href="./style.css"','href="/style.css"').replace('</head>',`<link rel="stylesheet" href="${route}style.css?v=${version}"></head>`).replace('src="./app.js"',`src="${route}app.js?v=${version}"`);
html=html.replace(/<img\b[^>]*data-lighting="(?:morning|evening|night-on|night-off)"[^>]*>/g,'');
if(current)html=html.replace('<button class="hotspot work-hotspot"', '<button class="hotspot floppy-hotspot" data-action="disk" aria-label="插入 Archived Works 软盘"></button><button class="hotspot work-hotspot"');
html=html.replace('aria-label="电脑：浏览设计作品"','aria-label="电脑外壳：拉近查看"');
if(current)html=html.replace('</main>', '<aside id="object-description" class="object-description" aria-live="polite" hidden><p class="object-description-meta"></p><h2></h2><p class="object-description-copy"></p></aside></main>').replace('<body>',`<body data-scene-version="current" data-final-stills="${finalStills.join(' ')}" data-final-motion="${finalMotion.join(' ')}" data-sticker-detail="${stickerDetail.join(' ')}" data-wall-photo-detail="${wallPhotoDetail.join(' ')}" data-paper-detail="${paperDetail.join(' ')}">`).replace('id="desk-clock"','id="desk-clock" hidden');
if(publishedAssets){
 html=html.replace('<body ',`<body data-vista-periods="${periods.join(' ')}" `)
  .replace('<link rel="preload" as="image" href="./assets/noon.jpg">','<!-- local-time preload -->')
  .replace('<img src="./assets/noon.jpg" id="noon-image" data-lighting="noon"','<img id="noon-image"');
}else if(current){
 const initialStill=paperDetail.includes('noon')?'./assets/final/noon/selected-paper.webp':
  finalStills.includes('noon')?'./assets/final/noon/selected.jpg':'./assets/noon-vista.jpg';
 html=html.replaceAll('./assets/noon.jpg',initialStill);
}
if(current)html=html.replace('data-surface="resume" data-surface-width="900" data-surface-height="1494.4537815"','data-surface="resume" data-surface-width="595" data-surface-height="842"').replace('aria-label="纸张上的完整简历"','aria-label="A4 简历首页，点击纸张底部按钮下载完整两页 CV"').replace('download="Hanx_CV_2026.pdf">Download PDF ↓','download="Hanxiong-Zhang-CV-2026.pdf" aria-label="Download Full CV — 2 pages">Download Full CV');
if(current)html=html.replace('data-surface="contact" data-surface-width="900" data-surface-height="550"','data-surface="contact" data-surface-width="500" data-surface-height="290"')
 .replace('<span class="sr-only">Hanxiong Zhang · UX / Interaction Designer</span>','<span class="sr-only">Hanxiong Zhang · 张翰雄 · UX Designer · Umeå, Sweden. Click the email to copy it, or the name to open LinkedIn.</span>')
 .replace('<a class="card-email" href="mailto:hanxiongzhang@hotmail.com">hanxiongzhang@hotmail.com ↗</a>','<a class="card-phone" href="tel:+46764424843" aria-label="Call +46 76 442 48 43">+46 76 442 48 43</a>')
 .replace('class="card-linkedin" href=','class="card-linkedin" aria-label="Hanxiong Zhang — open LinkedIn" title="Open LinkedIn" href=')
 .replace('<button class="card-copy" id="copy-card-email">Copy email ⧉</button>','<button class="card-copy" id="copy-card-email" aria-label="Copy hanxiongzhang@hotmail.com" title="Copy email">hanxiongzhang@hotmail.com</button>');
await writeFile(new URL('./index.html',out),html);
await writeFile(new URL('./build-info.json',out),JSON.stringify({
 version,localOnly:true,method:m.method,assets,
 ...(current?{finalRender:{stills:finalStills,motion:finalMotion,stickerDetail,wallPhotoDetail,paperDetail,resolution:[1920,1080],fps:FINAL_MOTION_FPS,sourceFps:30,
  cvEntry:{...CV_ENTRY_VIDEO,periods:finalMotion}}}:{}),
 memory:{profile:'compact',cvMedia:'on-demand; 15s idle release',homePaperSizes:{resume:[1024,1707],contact:[768,512]}},
 portfolio:{
  type:current?'native-selected-works':'native-static-gallery',
  ...(current?{figmaNode:'3550:255',designSize:[1230,900],projectCoverCount:5}:{}),
  caseFrames:'one on demand inside the project dialog',
  projectRoutes:Object.fromEntries((current?[3,5,2,4,1,6,9]:[3]).map(id=>[id,'/portfolio'+projectRoutes[id]])),
  galleryThumbs:{count:current?6:5,size:[320,180],encodedBytes:galleryBytes},
  transition:current?'View Project opens the window with a 150ms entrance':'1000ms physical gallery focus; immediate project window with 150ms entrance',
  routing:current?'One history entry per project window; shareable standalone cases':'One gallery history entry per open project window; shareable standalone cases',
  shellAction:'Shared 1000ms quintic close-up with physically attached gallery',
  exit:current?'Close over the unchanged desk, keeping the screen collection and scroll position':'Return to the gallery collection and scroll position; reverse the gallery focus to return to the desk'
 }
},null,2));
// Existing standalone case HTML still references this helper. The scene does not.
await copyFile(new URL('./cv-focus/portfolio-bridge.js',root),new URL('./portfolio-bridge.js',out));
console.log(`CV camera sample ${version}: http://127.0.0.1:4175${route}index.html`);
