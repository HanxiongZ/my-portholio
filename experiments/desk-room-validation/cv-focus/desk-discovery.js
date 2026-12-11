const discoverable=':is(.work-hotspot,.lamp-hotspot,.resume-hotspot,.contact-hotspot,.floppy-hotspot,.experience-object-hotspot)';
const sweepDuration=1500;
const hintDuration=2600;

export function mountDeskDiscovery(stage){
 const body=document.body;
 const viewport=stage.closest('.viewport');
 for(const hotspot of stage.querySelectorAll(discoverable)){
  const dot=hotspot.querySelector('.hotspot-dot')||document.createElement('span');
  dot.classList.add('hotspot-dot','desk-discovery-marker');
  dot.setAttribute('aria-hidden','true');
  if(!dot.parentNode)hotspot.append(dot);
 }

 let previous,segments=[],timeout=0;
 function clear(){
  previous=null;segments=[];clearTimeout(timeout);delete body.dataset.deskHints;
 }

 viewport.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||event.buttons)return;
  if(body.matches('.debug-mode,.portfolio-active,.cv-active,[data-reading]')||
     stage.matches('.is-focused,[data-zooming=true],[data-disk-swapping],[data-light-switching]'))return;
  const {clientX:x,clientY:y,timeStamp:time}=event;
  if(!previous||time-previous.time>650){previous={x,y,time};segments=[];return;}
  const dx=x-previous.x,dy=y-previous.y;
  const distance=Math.hypot(dx,dy);
  if(distance<14)return;
  previous={x,y,time};
  segments.push({dx,dy,distance,time});
  segments=segments.filter(segment=>time-segment.time<=sweepDuration);

  let travel=0,turns=0;
  segments.forEach((step,index)=>{
   travel+=step.distance;
   const last=segments[index-1];
   if(last&&last.dx*step.dx+last.dy*step.dy<-.35*last.distance*step.distance)turns++;
  });
  if(body.dataset.deskHints||turns>=2&&travel>=Math.max(140,Math.min(innerWidth,innerHeight)*.22)){
   body.dataset.deskHints='true';
   clearTimeout(timeout);timeout=setTimeout(clear,hintDuration);
  }
 },{passive:true});
 viewport.addEventListener('pointerleave',clear);
 viewport.addEventListener('pointerdown',clear,{capture:true});
 window.addEventListener('desk:portfolio',clear);
 document.addEventListener('visibilitychange',clear);
}
