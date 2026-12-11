import {lightingKey} from '../lighting-presets.js';
import {finalMedia,hasFinalMotion} from '../final-media.js';
import {finalMotionFile} from './final-motion-video.js';

function videoEvent(video,name,signal){
 return new Promise((resolve,reject)=>{
  video.addEventListener(name,resolve,{once:true,signal});
  video.addEventListener('error',()=>reject(new Error('Disk clip unavailable')),{once:true,signal});
  signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
 });
}

function diskSeated(video,signal){
 return new Promise((resolve,reject)=>{
  let cancelFrame,shown=false;
  function cleanup(){cancelFrame?.();video.removeEventListener('ended',finish);signal.removeEventListener('abort',abort);}
  function finish(){cleanup();resolve();}
  function abort(){cleanup();reject(signal.reason);}
  function schedule(){
   if(video.requestVideoFrameCallback){
    const id=video.requestVideoFrameCallback(check);
    cancelFrame=()=>video.cancelVideoFrameCallback(id);
   }else{
    const id=requestAnimationFrame(check);
    cancelFrame=()=>cancelAnimationFrame(id);
   }
  }
  function check(_,metadata){
   // Keep the home plate visible until the decoder presents the swap clip.
   if(!video.paused&&video.readyState>=2){
    if(!shown){video.classList.add('is-playing');shown=true;}
    // Keep the seat point at 0.7 seconds for both playback cadences.
    if((metadata?.mediaTime??video.currentTime)>=.699){finish();return;}
   }
   schedule();
  }
  video.addEventListener('ended',finish,{once:true});
  signal.addEventListener('abort',abort,{once:true});
  schedule();
 });
}

export function mountDiskSwap(stage,base,{getLighting,canSwap,getMotion}){
 const trigger=stage.querySelector('.floppy-hotspot');
 const video=document.createElement('video');
 video.className='disk-swap-video';video.muted=true;video.playsInline=true;
 video.preload='none';video.disablePictureInPicture=true;video.setAttribute('aria-hidden','true');
 stage.append(video);
 let archived=false,busy=false;
 const announce=text=>{document.querySelector('#announcement').textContent=text;};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 stage.dataset.disk='selected';

 function primeClip(key,direction){
  const source=hasFinalMotion(key)
   ?finalMedia(key,finalMotionFile('swap-'+direction))
   :'./assets/'+key+'-swap-'+direction+'.mp4';
  if(video.getAttribute('src')!==source){video.preload='auto';video.src=source;}
  else if(video.error)video.load();
 }
 function warmClip(){
  if(busy||!canSwap()||reduced.matches||!getMotion())return;
  primeClip(lightingKey(...getLighting()),archived?'selected':'archive');
 }
 trigger.addEventListener('pointerenter',warmClip);
 trigger.addEventListener('focus',warmClip);

 async function setDisk(next){
  const [period,lamp]=getLighting();
  if(!await base.setRoomVariant(next,period,lamp))throw new Error('Disk state could not be applied');
  archived=next;
  stage.dataset.disk=archived?'archive':'selected';
  trigger.setAttribute('aria-label',archived?'插入 Selected Works 软盘':'插入 Archived Works 软盘');
  stage.dispatchEvent(new CustomEvent('desk:diskchange',{detail:{archived}}));
 }
 async function swapDisk(){
  if(busy||!canSwap())return;
  busy=true;
  const locked=[...stage.querySelectorAll('.hotspot:not(.floppy-hotspot),.screen')].map(node=>[node,node.inert]);
  locked.forEach(([node])=>{node.inert=true;});
  const motion=getMotion();
  const [period,lamp]=getLighting(),key=lightingKey(period,lamp);
  const next=!archived,direction=next?'archive':'selected';
  stage.dataset.diskSwapping='true';
  trigger.setAttribute('aria-disabled','true');
  announce(next?'正在换入 Archived Works':'正在换入 Selected Works');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(new Error('Disk clip timed out')),15000);
  async function commit(){
   await setDisk(next);
   announce(archived?'Archived Works 已载入':'Selected Works 已载入');
  }
  try{
   const prepared=base.prepareRoomVariant(next,period,lamp);
   if(motion&&!reduced.matches){
    primeClip(key,direction);
    const loaded=video.readyState>=2?Promise.resolve():videoEvent(video,'loadeddata',controller.signal);
    await Promise.all([prepared,loaded]);
    base.setMotion(false);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const ended=videoEvent(video,'ended',controller.signal);
    const seated=diskSeated(video,controller.signal).then(commit);
    await Promise.all([video.play(),seated,ended]);
   }else{
    await prepared;
    await commit();
   }
   await new Promise(resolve=>requestAnimationFrame(resolve));
  }catch(error){
   console.warn('Unable to swap disks',error);
   announce('软盘暂时无法切换，请重试');
  }finally{
   clearTimeout(timeout);controller.abort();
   video.classList.remove('is-playing');
   video.pause();video.removeAttribute('src');video.load();
   delete stage.dataset.diskSwapping;trigger.removeAttribute('aria-disabled');
   locked.forEach(([node,inert])=>{node.inert=inert;});
   base.setMotion(motion);
   busy=false;
  }
 }
 return {swap:swapDisk,restore:next=>next===archived?Promise.resolve():setDisk(next)};
}
