import {FOCUS_DURATION_MS} from '../focus-motion.js';
import {advanceSpring,nativeFocusPose,fitPage} from './computer-motion.js';
import {profiling,recordPaint} from './motion-profile.js';
import {createNativeGallery,GALLERY_SIZE,deskProjectPath} from './native-gallery.js';
import {SELECTED_WORKS_SIZE} from './selected-works.js';
import {mountProjectWindow} from './project-window.js';

const mounted=new WeakMap();
export function mountComputerPortfolio({screen,setSuspended,returnToDesk,projects,archivedProjects,selectedWorks=false,captureRoom=()=>null,restoreRoom}){
 if(mounted.has(screen))return mounted.get(screen);
 const viewport=document.querySelector('.viewport'),stage=screen.closest('#stage');
 const windowView=document.createElement('section');windowView.className='portfolio-window';windowView.dataset.mode='small';windowView.dataset.placement='screen';windowView.setAttribute('aria-label','Hanxiong Zhang portfolio');windowView.hidden=true;
 const gallery=createNativeGallery(projects,{selectedWorks});
 windowView.append(gallery);screen.append(windowView);
 let designSize;
 function setGalleryLayout(layout){
  gallery.dataset.layout=layout;windowView.dataset.layout=layout;
  designSize=layout==='selected'?SELECTED_WORKS_SIZE:GALLERY_SIZE;
  gallery.style.width=designSize.width+'px';gallery.style.height=designSize.height+'px';
 }
 setGalleryLayout(gallery.dataset.layout||'legacy');
 let collection=selectedWorks?'Selected works':'Selected work';
 if(archivedProjects)stage.addEventListener('desk:diskchange',event=>{
  const archived=event.detail.archived;
  collection=archived?'Archived works':selectedWorks?'Selected works':'Selected work';
  const config=archived?{title:collection,routes:new Map(archivedProjects.map(({id})=>[id,deskProjectPath(id)]))}:{selectedWorks};
  const next=createNativeGallery(archived?archivedProjects:projects,config);
  gallery.replaceChildren(...next.childNodes);
  gallery.setAttribute('aria-label',next.getAttribute('aria-label'));
  if(next.dataset.nodeId)gallery.dataset.nodeId=next.dataset.nodeId;
  else delete gallery.dataset.nodeId;
  setGalleryLayout(next.dataset.layout||'legacy');
  if(phase==='small')localFit();else paint();
 });
 let phase='small',target=0,spring={value:0,velocity:0},view={width:innerWidth,height:innerHeight};
 let raf=0,lastTime=0,saved=null,start=null,baseInert=false,room={scale:1,tx:0,ty:0};
 let motionMode='timeline',travel={from:0,elapsed:0,duration:FOCUS_DURATION_MS};
 let ready=false,closing=false,selectedLink=null,restoreRevision=0;
 const names=new Map([...projects,...(archivedProjects||[])].map(project=>[deskProjectPath(project.id),project.id===2?'Beyond the Click':project.title]));
 const galleryEntry=()=>history.state?.deskWorks;
 const caseEntry=()=>history.state?.deskCase;
 const feed=()=>gallery.querySelector('.selected-feed');
 function galleryURL(){
  const url=new URL(location.href);
  url.searchParams.set('view','gallery');
  url.searchParams.delete('project');
  url.searchParams.delete('works');
  return url;
 }
 function caseURL(path){
  const url=galleryURL();
  url.searchParams.set('project',path.split('/').at(-1));
  if(stage.dataset.disk==='archive')url.searchParams.set('works','archive');
  return url;
 }
 const caseWindow=mountProjectWindow({onClose:closeCase,onNavigate:path=>{
  const entry=caseEntry();
  if(!entry||entry.path===path||!/^\/portfolio\/project\/[1-9]$/.test(path))return;
  history.replaceState({...history.state,deskCase:{...entry,path}},'',caseURL(path));
  caseWindow.updateTitle(names.get(path)||'Project details');
 }});
 function syncCase(){
  const entry=caseEntry();
  if(!entry){caseWindow.hide();return;}
  if(!caseWindow.open)caseWindow.show(entry.path,names.get(entry.path)||'Project details',document.body.dataset.period==='night');
 }
 function closeCase(){
  if(closing)return;
  if(caseEntry()?.overGallery){closing=true;history.back();return;}
  const state={...history.state};delete state.deskCase;
  history.replaceState(state,'',galleryURL());
  syncCase();restoreGallery(galleryEntry());
 }
 function saveGallery(){
  const entry=galleryEntry();
  if(!entry)return;
  history.replaceState({...history.state,deskWorks:{
   ...entry,room:captureRoom(),scroll:feed()?.scrollTop||0,
   project:selectedLink?new URL(selectedLink.href).pathname:entry.project
  }},'');
 }
 function selectLink(link){
  selectedLink?.removeAttribute('data-selected');
  selectedLink=link;
  if(link)link.dataset.selected='true';
 }
 function restoreGallery(entry){
  const list=feed();
  if(list)list.scrollTop=entry?.scroll||0;
  const link=entry?.project&&[...gallery.querySelectorAll('a[href]')]
    .find(node=>new URL(node.href).pathname===entry.project);
  selectLink(link||null);
  (link||gallery).focus({preventScroll:true});
 }
 const auditHold=profiling?Number(new URLSearchParams(location.search).get('hold')):0;let auditHeld=false;
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||document.querySelector('#motion')?.getAttribute('aria-pressed')==='false';
 const moving=()=>phase==='entering'||phase==='exiting';
 function setPhase(value){phase=value;windowView.dataset.mode=value;stage.dataset.computerMode=value;}
 function localFit(){
  const style=getComputedStyle(screen),width=parseFloat(style.width),height=parseFloat(style.height);
  if(!width||!height)return;
  const fit=fitPage({width,height},designSize);
  gallery.style.transform='translate3d('+fit.x+'px,'+fit.y+'px,0) scale('+fit.scale+')';
 }
 function attachToScreen(){
  if(windowView.parentNode!==screen)screen.append(windowView);
  windowView.dataset.placement='screen';windowView.style.cssText='';localFit();
 }
 function normalGeometry(){
  if(phase!=='small')return;
  const style=getComputedStyle(screen);
  windowView.hidden=screen.dataset.welcomeState==='playing'||screen.classList.contains('cv-offscreen')||style.visibility==='hidden';
  windowView.inert=screen.inert;gallery.inert=screen.inert;localFit();
 }
 function portalGeometry(pose){
  if(windowView.parentNode!==document.body)document.body.append(windowView);
  windowView.dataset.placement='viewport';
  const sx=pose.width/view.width,sy=pose.height/view.height,fit=fitPage(pose,designSize);
  windowView.style.width=view.width+'px';windowView.style.height=view.height+'px';
  windowView.style.transform='translate3d('+pose.left+'px,'+pose.top+'px,0) scale('+sx+','+sy+')';
  windowView.style.borderRadius=pose.radiusX/sx+'px / '+pose.radiusY/sy+'px';
  windowView.style.setProperty('--glass-opacity',String(pose.glass));
  gallery.style.transform='translate3d('+fit.x/sx+'px,'+fit.y/sy+'px,0) scale('+fit.scale/sx+','+fit.scale/sy+')';
 }
 function paint(){
  const profileStart=profiling?performance.now():0,pose=nativeFocusPose(start,view,spring.value);room=pose.room;
  viewport.style.transform='translate3d('+room.tx+'px,'+room.ty+'px,0) scale('+room.scale+')';
  if(pose.portal)portalGeometry(pose);
  else if(windowView.parentNode!==screen)attachToScreen();
  // While the bezel is visible the gallery inherits the exact same ancestor
  // transforms, including shell close-up/parallax/CV projection. No RAF chase.
  stage.dataset.computerProgress=spring.value.toFixed(4);recordPaint(profileStart);
 }
 function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
 function freezeRoom(){
  saved={stageTransform:stage.style.transform,stageTransition:stage.style.transition,viewportTransform:viewport.style.transform,viewportOrigin:viewport.style.transformOrigin,viewportWillChange:viewport.style.willChange};
  setSuspended(true);const transform=getComputedStyle(stage).transform;
  stage.style.transition='none';stage.style.transform=transform==='none'?'none':transform;
  const rect=screen.getBoundingClientRect();start={left:rect.left,top:rect.top,width:rect.width,height:rect.height};localFit();
  viewport.style.transformOrigin='0 0';viewport.style.willChange='transform';
  window.dispatchEvent(new CustomEvent('desk:portfolio',{detail:{active:true}}));
 }
 function finishSmall(){
  spring={value:0,velocity:0};target=0;lastTime=0;
  if(saved){
   viewport.style.transform=saved.viewportTransform;viewport.style.transformOrigin=saved.viewportOrigin;viewport.style.willChange=saved.viewportWillChange;
   stage.style.transition=saved.stageTransition;stage.style.transform=saved.stageTransform;saved=null;
  }
  attachToScreen();room={scale:1,tx:0,ty:0};viewport.inert=baseInert;document.body.classList.remove('portfolio-active');
  gallery.style.willChange='';setPhase('small');windowView.inert=false;gallery.inert=false;setSuspended(false);
  window.dispatchEvent(new CustomEvent('desk:portfolio',{detail:{active:false}}));normalGeometry();
  if(stage.classList.contains('is-focused'))returnToDesk?.();
  stage.querySelector('.work-hotspot')?.focus({preventScroll:true});
 }
 function finishFull(){
  spring={value:1,velocity:0};setPhase('full');paint();gallery.inert=false;
  restoreGallery(galleryEntry());
  syncCase();
 }
 function tick(now){
  raf=0;if(document.hidden)return;
  if(!moving()){lastTime=0;if(phase==='small')normalGeometry();return;}
  const dt=lastTime?Math.min(.05,(now-lastTime)/1000):0;lastTime=now;
  let done=false;
  if(motionMode==='timeline'){
   travel.elapsed+=dt*1000;const t=Math.min(1,travel.elapsed/travel.duration);
   spring={value:travel.from+(target-travel.from)*t,velocity:t<1?(target-travel.from)/(travel.duration/1000):0};done=t===1;
  }else{
   // A mid-flight cancellation brakes the current velocity before reversing.
   spring=advanceSpring(spring,target,dt,9);done=Math.abs(spring.value-target)<.0004&&Math.abs(spring.velocity)<.004;
  }
  paint();
  if(target&&!auditHeld&&auditHold>0&&auditHold<1&&spring.value>=auditHold){auditHeld=true;spring={value:auditHold,velocity:0};paint();stage.dataset.motionAuditHold='true';return;}
  if(done){if(target)finishFull();else finishSmall();return;}
  schedule();
 }
 function beginFlight(){
  const reversing=moving();
  if(!saved)freezeRoom();
  motionMode=reversing?'spring':'timeline';travel={from:spring.value,elapsed:0,duration:FOCUS_DURATION_MS};
  setPhase(target?'entering':'exiting');windowView.hidden=false;windowView.inert=false;gallery.inert=true;gallery.style.willChange='transform';
  if(reduced()){if(target)finishFull();else finishSmall();return;}
  lastTime=0;schedule();
 }
 function showGallery(instant=false){
  if(phase==='full'||phase==='entering')return;
  window.dispatchEvent(new Event('desk:openportfolio'));
  if(phase==='small'){baseInert=viewport.inert;auditHeld=false;normalGeometry();}
  target=1;
  if(instant){
   if(!saved)freezeRoom();
   windowView.hidden=false;windowView.inert=false;finishFull();
  }else beginFlight();
  viewport.inert=true;document.body.classList.add('portfolio-active');
 }
 function open(){
  if(phase==='full'||phase==='entering')return;
  if(!galleryEntry()){
   history.pushState({...history.state,deskWorks:{
    overDesk:true,room:captureRoom(),scroll:feed()?.scrollTop||0,project:null
   }},'',galleryURL());
  }
  showGallery();
 }
 function closeGallery(){
  if(phase==='small'||phase==='exiting')return;
  caseWindow.hide();target=0;beginFlight();
 }
 function close(){
  if(phase==='small'){if(stage.classList.contains('is-focused'))returnToDesk?.();return;}
  if(closing||phase==='exiting')return;
  saveGallery();
  const entry=galleryEntry();
  if(entry?.overDesk){closing=true;history.back();return;}
  const url=new URL(location.href);
  url.searchParams.delete('view');
  const state={...history.state};delete state.deskWorks;
  history.replaceState(state,'',url);
  closeGallery();
 }
 async function followHistory(instant=false){
  closing=false;
  const revision=++restoreRevision;
  const entry=galleryEntry();
  if(!entry){closeGallery();return;}
  if(phase==='full'){
   gallery.inert=false;syncCase();
   if(!caseWindow.open)restoreGallery(entry);
   return;
  }
  if(entry.room)await restoreRoom?.(entry.room).catch(error=>console.warn('Desk state could not be restored',error));
  if(revision!==restoreRevision)return;
  showGallery(instant);
 }
 function restore(){
  ready=true;
  const query=new URLSearchParams(location.search);
  if(!galleryEntry()&&query.get('view')==='gallery'){
   const archived=query.get('works')==='archive'&&Boolean(archivedProjects);
   const id=query.get('project');
   const path=/^[1-9]$/.test(id||'')?deskProjectPath(Number(id)):null;
   history.replaceState({...history.state,
    deskWorks:{overDesk:false,room:{...captureRoom(),archived},scroll:0,project:path},
    ...(path?{deskCase:{path,overGallery:false}}:{})
   },'',path?location.href:galleryURL());
  }
  if(galleryEntry())void followHistory(true);
 }

 windowView.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest('a[href]');
  if(link&&(link.target==='_blank'||link.hasAttribute('download')))return;
  if(phase==='small'||phase==='exiting'){
   event.preventDefault();open();return;
  }
  if(!link)return;
  event.preventDefault();
  if(phase!=='full'||caseWindow.open||closing)return;
  const path=new URL(link.href).pathname;
  selectLink(link);saveGallery();
  history.pushState({...history.state,deskCase:{path,overGallery:true}},'',caseURL(path));
  syncCase();
 });
 document.addEventListener('keydown',event=>{
  if(phase!=='small'&&event.key==='Escape'){
   event.preventDefault();event.stopImmediatePropagation();
   if(!event.repeat){if(caseWindow.open)closeCase();else close();}
   return;
  }
  if(['Enter',' '].includes(event.key)&&event.target.closest('#screen .screen-welcome'))queueMicrotask(open);
 },{capture:true});
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.target.closest('[data-focus-target]'))return;
  if(event.composedPath().includes(screen)&&!event.composedPath().includes(windowView))open();
  else if(phase==='full'&&!windowView.contains(event.target)&&event.target.closest('.viewport'))close();
 });
 new MutationObserver(()=>{if(phase==='small')schedule();}).observe(screen,{attributes:true,attributeFilter:['data-welcome-state','inert','class','style']});
 new MutationObserver(()=>{if(phase==='small')schedule();}).observe(stage,{attributes:true,attributeFilter:['class']});
 new ResizeObserver(()=>{if(windowView.parentNode===screen)localFit();if(phase==='small')schedule();}).observe(screen);
 window.addEventListener('resize',()=>{
  if(saved){const rect=screen.getBoundingClientRect();start={left:(rect.left-room.tx)/room.scale,top:(rect.top-room.ty)/room.scale,width:rect.width/room.scale,height:rect.height/room.scale};}
  view={width:innerWidth,height:innerHeight};if(phase==='full'||moving())paint();else schedule();
 });
 document.addEventListener('visibilitychange',()=>{
  lastTime=0;
  if(document.hidden){cancelAnimationFrame(raf);raf=0;}
  else schedule();
 });
 window.addEventListener('popstate',()=>{if(ready)void followHistory();});
 window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);raf=0;});
 window.addEventListener('pageshow',event=>{
  lastTime=0;
  if(event.persisted&&ready)void followHistory(true);
  else schedule();
 });
 matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',event=>{if(event.matches&&moving()){if(target)finishFull();else finishSmall();}});
 screen.dataset.portfolioMounted='true';normalGeometry();
 const controls={open,close,restore};mounted.set(screen,controls);return controls;
}
