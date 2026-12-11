import masks from '../cv/generated/download-ink.json';
import {finalMedia,hasFinalMotion} from '../final-media.js';

// Use the original Blender crop and its transparent UV coverage. Only the
// small rendered patch fades, so the full reading image stays on its own layer.
export function mountPrintedInkFeedback({stage,scrollContent,reading,base,assetRoot}){
  const button=stage.querySelector('.paper-download');
  if(!button)return;

  const layer=document.createElement('div');
  layer.className='cv-printed-ink-layer';
  layer.style.aspectRatio=`${reading.width} / ${reading.height}`;
  layer.setAttribute('aria-hidden','true');
  const patch=new Image();
  patch.alt='';
  function place(rect){
    const [left,top,width,height]=rect.map(value=>`${value*100}%`);
    Object.assign(patch.style,{left,top,width,height});
  }
  layer.append(patch);
  scrollContent.append(layer);

  const variants=Object.fromEntries(Object.entries(masks.home.variants).map(([key,file])=>[key,assetRoot+file]));
  const optical={...masks.home,variants};
  let ready,readingKey;
  const finalMasks=new Map();
  function loadMasks(key){
    if(!finalMasks.has(key)){
      finalMasks.set(key,fetch(finalMedia(key,'ink.json')).then(response=>{
        if(!response.ok)throw Error('Printed button metadata unavailable');
        return response.json();
      }).then(async mask=>{
        const url=finalMedia(key,'ink-home.png');
        await base.preloadDownloadButtonHover?.(url);
        return {...mask,optical:{...mask.home,variants:{[key]:url,noon:url}}};
      }).catch(error=>{finalMasks.delete(key);throw error;}));
    }
    return finalMasks.get(key);
  }
  function preload(key=null){
    if(!ready||readingKey!==key){
      readingKey=key;
      const loading=(key?loadMasks(key):Promise.resolve(masks)).then(mask=>{
        if(readingKey!==key)return;
        place(mask.reading.rect);
        patch.src=key?finalMedia(key,'ink-reading.png'):assetRoot+masks.reading.file;
        return patch.decode();
      }).catch(error=>{
        if(ready===loading)ready=null;
        console.warn('Printed reading-button hover unavailable',error);
      });
      ready=loading;
    }
    return ready;
  }
  void preload();
  function warm(key){
    if(hasFinalMotion(key))void loadMasks(key).catch(error=>console.warn('Printed button hover preload unavailable',error));
  }
  warm(base.getLightKey());
  for(const [key,url] of Object.entries(variants)){
    if(hasFinalMotion(key))continue;
    void base.preloadDownloadButtonHover?.(url).catch(error=>console.warn('Printed button hover preload unavailable',error));
  }

  function set(strength){
    const cinematic=document.body.classList.contains('cv-active');
    layer.classList.toggle('is-visible',cinematic&&strength>0);
    const key=base.getLightKey();
    const revision=++hoverRevision;
    if(cinematic||!strength||!hasFinalMotion(key)){
      base.setDownloadButtonHover?.(cinematic?0:strength,optical);
    }else{
      void loadMasks(key).then(mask=>{
        if(revision===hoverRevision&&key===base.getLightKey())base.setDownloadButtonHover?.(strength,mask.optical);
      }).catch(error=>console.warn('Printed button hover unavailable',error));
    }
  }
  let hoverRevision=0;
  const update=()=>set(button.matches(':hover')||button.matches(':focus-visible')?1:0);
  button.addEventListener('pointerenter',()=>set(1));
  button.addEventListener('pointerleave',()=>set(button.matches(':focus-visible')?1:0));
  button.addEventListener('focus',update);
  button.addEventListener('blur',update);
  button.addEventListener('pointercancel',()=>set(0));
  window.addEventListener('desk:readingend',event=>{
    if(event.detail.reading==='resume')update();else set(0);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)set(0);});
  return {preload,warm,reset:()=>set(0)};
}
