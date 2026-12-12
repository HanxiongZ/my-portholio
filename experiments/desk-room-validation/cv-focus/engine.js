import {FOCUS_DURATION_MS,FOCUS_CSS_EASING} from '../focus-motion.js';
import {createRoom as createOriginalRoom} from '../room-engine.js';
import {placeDisplay} from '../scene-layout.js';
import {mountWorkOutline,mountPrinterOutline,mountDeskOutlines} from './work-outline.js';

import {mountDiskSwap} from './desk-objects.js';
import {mountPrintedInkFeedback} from './printed-ink-feedback.js';
import {lightingKey} from '../lighting-presets.js';
import {finalMedia,hasFinalMotion,hasFinalStill} from '../final-media.js';
import {finalFocusTiming} from './final-motion-video.js';

const ROOT=__DESK_ROUTE__+'assets/';
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>v*v*(3-2*v);
function event(target,name,timeout=12000,signal){return new Promise((resolve,reject)=>{const clean=()=>{clearTimeout(timer);target.removeEventListener(name,done);target.removeEventListener('error',fail);signal?.removeEventListener('abort',abort);},done=()=>{clean();resolve();},fail=()=>{clean();reject(Error(`CV media ${name} failed`));},abort=()=>{clean();reject(new DOMException('CV load cancelled','AbortError'));},timer=setTimeout(fail,timeout);target.addEventListener(name,done,{once:true});target.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();});}
async function prepare(prefix,mediaRoot,withVista){
 const manifest=prefix==='card'?'card-camera-path.json':'camera-path.json';
 const r=await fetch(mediaRoot+manifest);if(!r.ok)throw Error(`${prefix} camera assets unavailable`);const path=await r.json();
 const image=new Image();image.alt='';image.className='cv-reading-image';image.fetchPriority='low';
 function movie(){const v=document.createElement('video');v.className='cv-camera-video';v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='metadata';v.disablePictureInPicture=true;v.setAttribute('aria-hidden','true');return v;}
 const forward=movie(),backward=movie();
 let controller=null,loadedKey=null,firstFrame=null,still=null,returnFrame=null;
 const assets={path,image,forward,backward,encodedBytes:0,state:'empty',stillReady:false,release,loadEntry,loadReturn,timing};
 function release(){
   controller?.abort();controller=null;firstFrame=still=returnFrame=null;
   image.removeAttribute('src');
   for(const video of [forward,backward]){
     if(!video.hasAttribute('src'))continue;
     video.pause();video.removeAttribute('src');video.load();
   }
   assets.stillReady=false;assets.state='empty';
 }
 function source(file,root=mediaRoot){return loadedKey?finalMedia(loadedKey,file):root+file;}
 const focusTimings={in:finalFocusTiming(prefix,'in',path.video),out:finalFocusTiming(prefix,'out',path.video)};
 function timing(direction){return loadedKey?focusTimings[direction]:path.video;}
 function startVideo(video,direction){
   const clip=prefix+(withVista&&!loadedKey?'-vista':'');
   const first=event(video,'loadeddata',12000,controller.signal);
   video.preload='auto';video.src=source(timing(direction).file??clip+'-'+direction+'.mp4');
   return first;
 }
 function loadEntry(key,animate){
   if(!controller||loadedKey!==key){release();loadedKey=key;controller=new AbortController();assets.state='loading';}
   const signal=controller.signal;
   if(animate&&(!firstFrame||forward.error)){
     firstFrame=startVideo(forward,'in').catch(error=>{
       if(!signal.aborted)firstFrame=null;
       throw error;
     });
   }
   if(!still){
     image.src=source(path.reading.file,ROOT);
     still=image.decode().then(()=>{
       if(signal.aborted)throw new DOMException('CV load cancelled','AbortError');
       assets.stillReady=true;assets.state='ready';
     });
     // The still may finish before or after the independently streamed video.
     void still.catch(()=>{});
   }
   return {firstFrame,still};
 }
 function loadReturn(){
   if(!returnFrame||backward.error){
     const active=controller;
     returnFrame=startVideo(backward,'out').catch(error=>{
       if(controller===active)returnFrame=null;
       throw error;
     });
   }
   return returnFrame;
 }
 return assets;
}
export async function createRoom(options){
 const {stage,screen,clock,canvas,layout}=options;
 document.documentElement.style.setProperty('--focus-duration',FOCUS_DURATION_MS+'ms');
 document.documentElement.style.setProperty('--focus-easing',FOCUS_CSS_EASING);
 const syncWork=mountWorkOutline(stage);
 const currentObjects=document.body.dataset.sceneVersion==='current';
 const query=new URLSearchParams(location.search);
 const timingReview=currentObjects&&query.get('motion')==='review';
 const mediaRoot=timingReview?ROOT+'timing-review/':ROOT;
 const syncPrinter=currentObjects?mountPrinterOutline(stage,layout):null;
 const syncDesk=currentObjects?mountDeskOutlines(stage,layout):null;
 const syncObjectOutlines=camera=>{syncWork(camera);syncPrinter?.(camera);syncDesk?.(camera);};
 const initialLighting=currentObjects?options.initialLighting:'noon';
 const initialPeriod=initialLighting==='night-on'?'night':initialLighting;
 const [base,cv,card]=await Promise.all([createOriginalRoom({...options,initialLighting,memoryProfile:'compact',currentObjects,syncObjectOutlines,onReady(){}}),prepare('cv',mediaRoot,currentObjects&&!timingReview),currentObjects?prepare('card',mediaRoot,!timingReview).catch(error=>{console.warn(error);return null;}):null]);
 const films={resume:cv,contact:card};
 let subject='resume',assets=cv;
 const layer=document.createElement('div');layer.className='cv-camera-layer';layer.setAttribute('aria-hidden','true');layer.append(assets.image,assets.forward,assets.backward);stage.append(layer);
 const paper=stage.querySelector('[data-surface="resume"]'),surfaceContent=paper.querySelector('.surface-content');
 const contact=stage.querySelector('[data-surface="contact"]'),contactContent=contact.querySelector('.surface-content');
 const paperParent=paper.parentNode,paperNext=paper.nextSibling;
 const scrollView=document.createElement('div'),scrollContent=document.createElement('div');
 scrollView.className='cv-reading-scroll';scrollView.hidden=true;scrollView.tabIndex=0;scrollView.setAttribute('role','region');scrollView.setAttribute('aria-label','简历阅读区域');
 scrollContent.className='cv-scroll-content';scrollView.append(scrollContent);stage.append(scrollView);
 const inkFeedback=currentObjects?mountPrintedInkFeedback({stage,scrollContent,reading:cv.path.reading,base,assetRoot:ROOT}):null;
 let scrollRange=0,programmaticScroll=false;
 const surfaces=[['screen',screen],['clock',clock],['resume',paper],['contact',contact]].filter(([name])=>layout.overlays[name]);
 const originals=new Map(surfaces.map(([,el])=>[el,{style:el.style.cssText,width:el.dataset.surfaceWidth,height:el.dataset.surfaceHeight}]));
 const visibility=Object.fromEntries(Object.entries(films).filter(([,film])=>film).map(([key,film])=>[key,film.path.frames.map(frame=>{const [w,x,y,z]=frame.quaternion,forward=[-2*(x*z+w*y),-2*(y*z-w*x),-(1-2*(x*x+y*y))];return Object.fromEntries(surfaces.map(([name])=>[name,layout.overlays[name].corners.every(p=>{const b=[p[0],-p[2],p[1]];return b.reduce((sum,v,i)=>sum+(v-frame.camera[i])*forward[i],0)>.005;})]));})]));
 let phase='home',wanted=null,progress=0,pan=0,targetPan=0,motion=!matchMedia('(prefers-reduced-motion:reduce)').matches,suspended=false,current=null,frameCallback=null,raf=0,externalFocused=false,playToken=0,enterToken=0,releaseTimer=0;
 let playBaseline={totalVideoFrames:0,droppedVideoFrames:0},presentedTime=null,entryMedia=null;
 let stageSize={w:stage.clientWidth,h:stage.clientHeight};
 const reduced=()=>!motion||matchMedia('(prefers-reduced-motion:reduce)').matches;
 const maxPan=()=>Math.max(0,assets.path.reading.height/assets.path.reading.width*stageSize.w-stageSize.h);
 function inspect(){const d=stage.dataset;d.cvPhase=phase;d.cvSubject=subject;d.cvResources=assets.state;d.cvPipeline='blender-cycles-camera';d.cvPan=String(Math.round(pan));d.cvPanTarget=String(Math.round(targetPan));d.cvEncodedBytes=String(assets.encodedBytes);d.cvStillPixels=String(assets.state==='ready'?assets.path.reading.width*assets.path.reading.height:0);if(current){const q=current.getVideoPlaybackQuality?.();if(q){d.cvVideoFrames=String(q.totalVideoFrames-playBaseline.totalVideoFrames);d.cvDroppedFrames=String(q.droppedVideoFrames-playBaseline.droppedVideoFrames);}}}
 function releaseIdle(){clearTimeout(releaseTimer);releaseTimer=0;if(phase==='home'){assets.release();inspect();}}
 function sample(time){const frames=assets.path.frames,last=frames.length-1,p=clamp(time)*last,index=Math.min(last-1,Math.floor(p)),f=p-index,a=frames[index],b=frames[index+1],view=visibility[subject];return{anchors:Object.fromEntries(Object.entries(a.anchors).map(([name,quad])=>[name,quad.map((p,i)=>p.map((v,j)=>v+(b.anchors[name][i][j]-v)*f))])),visible:Object.fromEntries(Object.keys(view[index]).map(name=>[name,view[index][name]&&view[index+1][name]])),blur:Object.fromEntries(Object.entries(a.blur||{}).map(([name,v])=>[name,v+((b.blur?.[name]??v)-v)*f]))};}
 function draw(s=sample(1)){const {w,h}=stageSize,offset=scrollView.hidden?pan:0;assets.image.style.transform=`translateY(${-offset}px)`;
   for(const [name,el]of surfaces){
     const quad=s.anchors[name]?.map(([x,y])=>[x,y-offset/h]);if(!quad)continue;
     const off=!s.visible[name]||quad.every(([x])=>x<-.05)||quad.every(([x])=>x>1.05)||quad.every(([,y])=>y<-.1)||quad.every(([,y])=>y>1.1)||quad.some(p=>p.some(v=>!Number.isFinite(v)||Math.abs(v)>100));
     el.classList.toggle('cv-offscreen',off);if(off)continue;
     if(name==='screen'){el.style.left=el.style.top='0';el.style.width=w*layout.overlays.screen.rect[2]+'px';el.style.height=h*layout.overlays.screen.rect[3]+'px';el.dataset.surfaceWidth=w*layout.overlays.screen.rect[2];el.dataset.surfaceHeight=h*layout.overlays.screen.rect[3];}
     placeDisplay(el,quad,w,h,true);if(name==='screen'||name==='clock')el.style.filter=`blur(${Math.min(14,(s.blur[name]||0)*w/1280)}px)`;
   }
 }
 function interactive(value){
   for(const [name,element,content] of [['resume',paper,surfaceContent],['contact',contact,contactContent]]){
     const enabled=value&&name===subject;
     element.inert=content.inert=!enabled;element.querySelector('.surface-cover').hidden=enabled;
   }
   screen.inert=clock.inert=true;
 }
 function showCinematic(){
   base.setSuspended(true);
   document.body.classList.add('cv-active');
   document.body.classList.toggle('card-cinematic',subject==='contact');
   layer.classList.remove('is-preparing');
 }
 function cancelFrame(){if(current&&frameCallback!==null&&current.cancelVideoFrameCallback)current.cancelVideoFrameCallback(frameCallback);if(raf)cancelAnimationFrame(raf);frameCallback=null;raf=0;}
 function movieFrame(video,direction,t){
   const timing=assets.timing(direction);
   const travel=clamp((t-timing.motionStart)/timing.motionDuration),lead=ease(clamp(t/timing.motionStart)),tail=ease(clamp((t-timing.motionStart-timing.motionDuration)/timing.endpointSettle));
   // Reveal only a frame delivered by the decoder, never a stale paused frame
   // left over from the previous playback. Holds keep both images registered.
   layer.classList.toggle('show-in',direction==='in');layer.classList.toggle('show-out',direction==='out');
   video.style.opacity=String(direction==='in'?lead:1-tail);
   assets.image.style.opacity=String(direction==='in'?(assets.stillReady?tail:0):1-lead);
   // The lead frames have the home framing. Keep the live screen in its home
   // projection until the camera actually moves.
   if(direction==='out'||travel>0)draw(sample(direction==='in'?travel:1-travel));
   stage.dataset.cvMediaTime=t.toFixed(3);
 }
 function follow(video,direction){
   cancelFrame();
   const next=()=>{if(video.requestVideoFrameCallback)frameCallback=video.requestVideoFrameCallback(update);else raf=requestAnimationFrame(update);};
   function update(_,metadata){
     if(video!==current)return;
     if(video.paused||video.readyState<2){if(!suspended&&!document.hidden)next();return;}
     const time=metadata?.mediaTime??video.currentTime;
     if(presentedTime===null){
       showCinematic();
       stage.dataset.cvFirstShownTime=time.toFixed(3);
       stage.dataset.cvAwaitingFrame='false';
     }
     presentedTime=time;
     movieFrame(video,direction,time);
     next();
   }
   next();
 }
 function scrollToPan(value){
   targetPan=Math.max(0,Math.min(scrollRange,value));
   if(Math.abs(scrollView.scrollTop-targetPan)<.5)return;
   programmaticScroll=true;scrollView.scrollTo({top:targetPan,behavior:reduced()?'instant':'smooth'});
 }
 function recordScroll(){
   if(scrollView.hidden)return;
   pan=Math.max(0,Math.min(scrollRange,scrollView.scrollTop));progress=scrollRange?pan/scrollRange:0;
   if(!programmaticScroll||Math.abs(targetPan-pan)<.5){programmaticScroll=false;targetPan=pan;}
   inspect();window.dispatchEvent(new CustomEvent('desk:cvscroll',{detail:{progress}}));
 }
 scrollView.addEventListener('scroll',recordScroll,{passive:true});
 function mountReading(){
   scrollRange=maxPan();scrollContent.style.height=(scrollRange+stage.clientHeight)+'px';
   scrollContent.append(assets.image,paper);scrollView.hidden=false;scrollView.scrollTo({top:0,behavior:'instant'});assets.image.style.transform='';
   // One projection at rest. Native scrolling carries pixels and links together
   // on the compositor, with the OS trackpad's own momentum, not another lag.
   draw();stage.dataset.cvScrollDriver='native-compositor';
 }
 function unmountReading(){
   if(scrollView.hidden)return;
   recordScroll();scrollView.scrollTo({top:pan,behavior:'instant'});scrollView.hidden=true;programmaticScroll=false;
   layer.prepend(assets.image);paperParent.insertBefore(paper,paperNext);draw();
 }
 function resetStyles(){for(const [el,old]of originals){el.style.cssText=old.style;el.classList.remove('cv-offscreen');if(old.width===undefined)delete el.dataset.surfaceWidth;else el.dataset.surfaceWidth=old.width;if(old.height===undefined)delete el.dataset.surfaceHeight;else el.dataset.surfaceHeight=old.height;}}
 function home(){
   inspect();++playToken;++enterToken;cancelFrame();unmountReading();assets.forward.pause();assets.backward.pause();current=null;
   layer.classList.remove('is-preparing','show-reading','show-in','show-out');assets.image.style.opacity='0';phase='home';pan=targetPan=0;
   presentedTime=null;entryMedia=null;delete stage.dataset.cvAwaitingFrame;
   document.body.classList.remove('cv-active','card-cinematic');canvas.style.visibility='';resetStyles();
   if(queuedLighting){const next=queuedLighting;queuedLighting=null;void setLighting(...next);}
   const useFilm=hasFocusFilm(wanted);
   for(const [name,element,content] of [['resume',paper,surfaceContent],['contact',contact,contactContent]]){
     const active=!useFilm&&name===wanted;
     element.inert=false;content.inert=!active;element.querySelector('.surface-cover').hidden=active;
   }
   screen.inert=clock.inert=false;stage.dataset.zooming='false';staticResume=wanted==='resume'&&!useFilm;
   base.setReading(useFilm?null:wanted,progress);base.setFocused(externalFocused);base.setMotion(motion);base.setSuspended(suspended);
   clearTimeout(releaseTimer);releaseTimer=setTimeout(releaseIdle,15000);inspect();
   window.dispatchEvent(new CustomEvent('desk:readingend',{detail:{reading:wanted}}));if(useFilm)void enter(wanted);
 }
 function reading(){
   const requestedProgress=progress;inspect();cancelFrame();assets.forward.pause();assets.backward.pause();current=null;
   showCinematic();phase='reading';pan=targetPan=0;layer.classList.remove('show-out','show-in');layer.classList.add('show-reading');
   delete stage.dataset.cvAwaitingFrame;
   assets.image.style.opacity='1';stage.dataset.zooming='false';
   if(subject==='resume'){mountReading();scrollToPan(requestedProgress*scrollRange);}else draw();
   interactive(true);inspect();window.dispatchEvent(new CustomEvent('desk:readingend',{detail:{reading:subject}}));
   if(!reduced())void assets.loadReturn().catch(()=>{});
   if(wanted!==subject)exit();
 }
 function readingFailed(error){
   wanted=null;assets.release();home();
   window.dispatchEvent(new CustomEvent('desk:cvloaderror',{detail:{surface:subject}}));
   console.warn('Reading media unavailable',error);
 }
 async function finishEntry(token=enterToken){
   cancelFrame();
   try{await entryMedia.still;}catch(error){if(token===enterToken)readingFailed(error);return;}
   if(token===enterToken&&phase==='entering')reading();
 }
 async function play(direction){const token=++playToken,video=direction==='in'?assets.forward:assets.backward,timing=assets.timing(direction);cancelFrame();current=video;video.pause();video.playbackRate=timingReview||timing.file?1:timing.duration/(FOCUS_DURATION_MS/1000);video.style.opacity='0';presentedTime=null;stage.dataset.cvAwaitingFrame='true';
   try{
     // Keep the current still visible while seeking offscreen. CSS classes are
     // changed only after requestVideoFrameCallback confirms a decoded frame.
     if(video.currentTime>.001){const seeking=event(video,'seeked');video.currentTime=0;await seeking;}
     if(token!==playToken)return;
     playBaseline=video.getVideoPlaybackQuality?.()||{totalVideoFrames:0,droppedVideoFrames:0};
     if(suspended||document.hidden)return;
     follow(video,direction);await video.play();
   }catch(error){if(token!==playToken)return;console.warn('CV camera playback failed',error);stage.dataset.cvPlaybackError=String(error);if(direction==='in')void finishEntry();else home();}
 }
 async function enter(name){
   const token=++enterToken;clearTimeout(releaseTimer);
   if(name!==subject){assets.release();subject=name;assets=films[name];layer.replaceChildren(assets.image,assets.forward,assets.backward);}
   const isCV=name==='resume';
   phase='loading';interactive(false);if(isCV)document.querySelector('#reading-hint').textContent='正在准备简历…';inspect();
   const key=filmKey(),animate=!reduced();
   entryMedia=assets.loadEntry(key,animate);
   if(isCV)void inkFeedback?.preload(key);
   try{await (animate?entryMedia.firstFrame:entryMedia.still);}catch(error){
     if(token!==enterToken)return;
     if(!animate){readingFailed(error);return;}
     // If the movie is unavailable, the original high-resolution still is
     // enough to open the reading view and keep the document accessible.
     console.warn('CV entry clip unavailable',error);
     phase='entering';void finishEntry(token);return;
   }
   if(token!==enterToken)return;if(wanted!==name){home();return;}
   if(isCV)document.querySelector('#reading-hint').textContent='滚动阅读简历';
   phase='entering';stage.dataset.zooming='true';base.setMotion(false);pan=targetPan=0;
   assets.image.style.opacity='0';assets.forward.style.opacity='0';layer.classList.add('is-preparing');inspect();
   // Let the original renderer neutralize home parallax before freezing it.
   // Its last sharp frame remains behind the movie throughout both handoffs.
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   if(token!==enterToken||phase!=='entering')return;
   if(!animate||reduced()){void finishEntry(token);return;}void play('in');}
 function exit(){if(phase!=='reading')return;unmountReading();targetPan=0;phase='returning';stage.dataset.zooming='true';interactive(false);inkFeedback?.reset();inspect();if(reduced()){home();return;}
   const token=enterToken;
   async function begin(){
     pan=0;draw();
     try{await assets.loadReturn();}catch(error){if(token===enterToken&&phase==='returning')home();return;}
     if(token===enterToken&&phase==='returning')void play('out');
   }
   if(pan<=.5||document.hidden){begin();return;}
   const from=pan,start=performance.now();
   function recenter(now){
     if(phase!=='returning')return;
     const t=clamp((now-start)/180);
     if(t===1){begin();return;}
     pan=from*(1-ease(t));draw();requestAnimationFrame(recenter);
   }
   requestAnimationFrame(recenter);
 }
 for(const film of Object.values(films).filter(Boolean)){
   film.forward.addEventListener('ended',()=>{if(assets===film&&phase==='entering')void finishEntry();});
   film.backward.addEventListener('ended',()=>{if(assets===film&&phase==='returning')home();});
   film.forward.addEventListener('error',()=>{if(current===film.forward&&phase==='entering')void finishEntry();});
   film.backward.addEventListener('error',()=>{if(current===film.backward&&phase==='returning')home();});
 }
 function pause(){current?.pause();cancelFrame();if(phase==='reading'){recordScroll();scrollView.scrollTo({top:pan,behavior:'instant'});programmaticScroll=false;targetPan=pan;}}
 function resume(){if(current&&!current.ended&&!suspended&&!document.hidden){follow(current,phase==='entering'?'in':'out');void current.play().catch(()=>{if(phase==='entering')void finishEntry();else home();});}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else resume();});window.addEventListener('pagehide',pause);window.addEventListener('pageshow',resume);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseIdle();});
 window.addEventListener('desk:portfolio',event=>{if(event.detail.active)releaseIdle();});
 new ResizeObserver(()=>{stageSize={w:stage.clientWidth,h:stage.clientHeight};if(phase==='reading'){if(subject==='resume'){scrollRange=maxPan();scrollContent.style.height=(scrollRange+stageSize.h)+'px';scrollView.scrollTo({top:progress*scrollRange,behavior:'instant'});recordScroll();}draw();}else if(current&&presentedTime!==null){movieFrame(current,phase==='entering'?'in':'out',presentedTime);}else if(phase==='returning'){draw();}}).observe(stage);
 let period=initialPeriod,lamp=initialLighting==='night-on',staticResume=false,lightingChange=Promise.resolve(),lightRevision=0,queuedLighting=null;
 function filmKey(){const key=lightingKey(period,lamp);return !timingReview&&hasFinalMotion(key)?key:null;}
 function hasFocusFilm(name){
  const available=filmKey()||period==='noon'&&(timingReview||!hasFinalStill('noon'));
  return Boolean(films[name]&&available&&stage.dataset.disk!=='archive'&&
    stage.dataset.lightSwitching!=='true'&&!(name==='resume'&&staticResume)&&
    !document.body.hasAttribute('data-optical-navigation'));
 }
 const swapDisk=currentObjects?mountDiskSwap(stage,base,{
  getLighting:()=>[period,lamp],
  getMotion:()=>{
   const key=lightingKey(period,lamp);
   return motion&&(!hasFinalStill(key)||hasFinalMotion(key));
  },
  canSwap:()=>phase==='home'&&!wanted&&!suspended&&!externalFocused&&stage.dataset.lightSwitching!=='true'
 }):undefined;
 if(currentObjects){
  const intent={};
  for(const hotspot of stage.querySelectorAll('[data-action="resume"],[data-action="contact"]')){
   const name=hotspot.dataset.action;
   hotspot.addEventListener('pointerenter',()=>{clearTimeout(intent[name]);intent[name]=setTimeout(()=>{if(phase==='home'&&!wanted&&!suspended&&hasFocusFilm(name))films[name]?.loadEntry(filmKey(),!reduced());},90);});
   hotspot.addEventListener('pointerleave',()=>{clearTimeout(intent[name]);intent[name]=setTimeout(()=>{if(phase==='home'&&!wanted)films[name]?.release();},4000);});
  }
 }
 for(const button of document.querySelectorAll('[data-time]')){
  const key=button.dataset.time;
  button.disabled=key!=='noon'&&!(currentObjects&&(key==='night'||hasFinalStill(key)||
    key==='auto'&&['morning','noon','evening','night-on'].every(hasFinalStill)));
 }
 document.querySelector('.lamp-hotspot').disabled=!currentObjects;
 document.querySelector('#mode').disabled=true;
 document.querySelector('#mode').textContent='Blender 成片';
 options.onReady();inspect();
 function setLighting(nextPeriod,nextLamp){
   if(!currentObjects)return base.setLighting('noon',false);
   if(stage.dataset.diskSwapping==='true')return lightingChange;
   if(phase!=='home'&&filmKey()){
    queuedLighting=[nextPeriod,nextLamp];
    return lightingChange;
   }
   if(period===nextPeriod&&lamp===nextLamp)return lightingChange;
   period=nextPeriod;lamp=nextLamp;
   inkFeedback?.warm(lightingKey(period,lamp));
   const revision=++lightRevision;stage.dataset.lightSwitching='true';
   lightingChange=base.setLighting(period,lamp).finally(()=>{
    if(revision===lightRevision)delete stage.dataset.lightSwitching;
   });
   return lightingChange;
 }
 return{
  ...base,
  swapDisk:swapDisk?.swap,
  restoreDisk:swapDisk?.restore,
  hasFocusFilm,
  setReading(name,p=0){
   wanted=name;progress=clamp(p);
   if(phase==='home'){
     const useFilm=hasFocusFilm(name);staticResume=name==='resume'&&!useFilm;
     if(useFilm)void enter(name);else base.setReading(name,p);
   }else if(name===subject){
     if(name==='resume'&&phase==='reading')scrollToPan(progress*scrollRange);
   }else{
     interactive(false);
     if(phase==='reading')exit();else if(phase==='loading'){assets.release();home();}
     else if(phase==='entering'&&(presentedTime===null||current?.ended||current?.error))home();
   }
  },
  scrollReading(pixels){if(wanted!=='resume'||staticResume)return false;if(phase==='reading'&&!suspended)scrollToPan((programmaticScroll?targetPan:scrollView.scrollTop)+pixels);return true;},
  handleReadingWheel(event){if(wanted!=='resume'||staticResume)return false;if(phase!=='reading'||suspended){event.preventDefault();return true;}programmaticScroll=false;if(scrollView.contains(event.target))return true;event.preventDefault();scrollView.scrollBy({top:event.deltaY*(event.deltaMode===1?24:event.deltaMode===2?stage.clientHeight:1),behavior:'instant'});return true;},
  getReadingMetrics(){return staticResume?base.getReadingMetrics():{maxPan:maxPan()};},
  setMotion(value){motion=value;if(phase==='home')base.setMotion(value);else if(phase==='reading'&&subject==='resume'&&reduced()){scrollView.scrollTo({top:targetPan,behavior:'instant'});recordScroll();}},
  setFocused(value){externalFocused=value;if(phase==='home')base.setFocused(value);},
  setLighting,
  setSuspended(value){suspended=value;if(phase==='home')base.setSuspended(value);else if(value)pause();else resume();},
  getStats(){return{...base.getStats(),renderMethod:'blender-cinematic',cvPhase:phase,cvResources:assets.state,encodedVideoBytes:assets.encodedBytes,video:current?.getVideoPlaybackQuality?.()};}
 };
}
