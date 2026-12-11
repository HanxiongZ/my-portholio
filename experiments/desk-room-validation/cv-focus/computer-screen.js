import {fitPage} from './computer-motion.js';
import {createNativeGallery,GALLERY_SIZE,deskProjectPath} from './native-gallery.js';
import {SELECTED_WORKS_SIZE} from './selected-works.js';
import {mountProjectWindow} from './project-window.js';

export function mountComputerPortfolio({screen,projects,archivedProjects,setSuspended,captureRoom,restoreRoom}){
 const stage=screen.closest('#stage');
 const viewport=stage.closest('.viewport');
 const typography=new URLSearchParams(location.search).get('gallery')==='reading'?'reading':'figma';
 const windowView=document.createElement('section');
 windowView.className='portfolio-window';
 windowView.dataset.mode='small';
 windowView.dataset.placement='screen';
 windowView.setAttribute('aria-label','Hanxiong Zhang portfolio');
 screen.append(windowView);

 const titles=new Map([...projects,...archivedProjects].map(project=>[
  deskProjectPath(project.id),project.id===2?'Beyond the Click':project.title
 ]));
 let gallery,designSize,selected,closing=false,ready=false,historyRevision=0;
 const caseEntry=()=>history.state?.deskCase;
 const feed=()=>gallery.querySelector('.selected-feed');

 function fitScreen(){
  windowView.hidden=screen.dataset.welcomeState==='playing'||screen.classList.contains('cv-offscreen');
  if(gallery.dataset.typography){
   if(windowView.dataset.placement==='settled')settleScreen();
   return;
  }
  if(!screen.clientWidth||!screen.clientHeight)return;
  const fit=fitPage({width:screen.clientWidth,height:screen.clientHeight},designSize);
  gallery.style.transform=`translate3d(${fit.x}px,${fit.y}px,0) scale(${fit.scale})`;
 }
 function moveGallery(parent){
  if(windowView.parentNode===parent)return;
  const active=windowView.contains(document.activeElement)?document.activeElement:null;
  const scroll=feed()?.scrollTop;
  parent.append(windowView);
  if(scroll!==undefined)feed().scrollTop=scroll;
  active?.focus({preventScroll:true});
 }
 function attachToScreen(){
  if(windowView.dataset.placement==='screen')return;
  windowView.dataset.placement='screen';
  windowView.removeAttribute('style');
  moveGallery(screen);
 }
 function settleScreen(){
  if(!gallery.dataset.typography||!stage.classList.contains('is-focused')||windowView.hidden)return;
  const {left,top,right,bottom}=screen.getBoundingClientRect();
  const snap=value=>Math.round(value*devicePixelRatio)/devicePixelRatio;
  Object.assign(windowView.style,{
   left:snap(left)+'px',top:snap(top)+'px',width:(snap(right)-snap(left))+'px',height:(snap(bottom)-snap(top))+'px'
  });
  windowView.dataset.placement='settled';
  // Outside the enlarged stage, Chrome can paint the text at its final size.
  moveGallery(viewport);
 }
 function showCollection(archived){
  attachToScreen();
  gallery=createNativeGallery(archived?archivedProjects:projects,archived?{
   title:'Archived works',routes:new Map(archivedProjects.map(({id})=>[id,deskProjectPath(id)])),explicitActions:true
  }:{selectedWorks:true,typography});
  designSize=archived?GALLERY_SIZE:SELECTED_WORKS_SIZE;
  windowView.dataset.layout=gallery.dataset.layout||'legacy';
  if(gallery.dataset.typography)windowView.dataset.typography=typography;
  else{
   delete windowView.dataset.typography;
   gallery.style.width=`${designSize.width}px`;
   gallery.style.height=`${designSize.height}px`;
  }
  windowView.replaceChildren(gallery);
  selected=null;
  fitScreen();
 }
 showCollection(false);
 stage.addEventListener('desk:diskchange',event=>showCollection(event.detail.archived));
 new ResizeObserver(fitScreen).observe(screen);
 new MutationObserver(fitScreen).observe(screen,{attributes:true,attributeFilter:['data-welcome-state','class']});
 new MutationObserver(()=>{
  if(!stage.classList.contains('is-focused'))attachToScreen();
  else requestAnimationFrame(()=>{
   // Reduced motion and other instantaneous changes have no transitionend.
   if(!stage.getAnimations().some(animation=>animation.transitionProperty==='transform'))settleScreen();
  });
 }).observe(stage,{attributes:true,attributeFilter:['class']});
 stage.addEventListener('transitionend',event=>{
  if(event.target===stage&&event.propertyName==='transform')settleScreen();
 });
 window.addEventListener('resize',fitScreen);

 function deskURL(){
  const url=new URL(location.href);
  for(const query of ['view','project','works'])url.searchParams.delete(query);
  return url;
 }
 function projectURL(path){
  const url=deskURL();
  url.searchParams.set('project',path.split('/').at(-1));
  if(stage.dataset.disk==='archive')url.searchParams.set('works','archive');
  return url;
 }
 const projectWindow=mountProjectWindow({onClose:close,onNavigate:path=>{
  const entry=caseEntry();
  if(!entry||entry.path===path||!/^\/portfolio\/project\/[1-9]$/.test(path))return;
  history.replaceState({...history.state,deskCase:{...entry,path}},'',projectURL(path));
  projectWindow.updateTitle(titles.get(path)||'Project details');
 }});

 function select(link){
  selected?.removeAttribute('data-selected');
  selected=link;
  if(selected)selected.dataset.selected='true';
 }
 function restoreGallery(snapshot){
  if(!snapshot)return;
  feed()?.scrollTo({top:snapshot.scroll||0,behavior:'instant'});
  select([...gallery.querySelectorAll('a[href]')].find(link=>link.pathname===snapshot.project));
 }
 function syncWindow(){
  const entry=caseEntry();
  if(Boolean(entry)===projectWindow.open)return;
  if(entry){
   window.dispatchEvent(new Event('desk:openportfolio'));
   projectWindow.show(entry.path,titles.get(entry.path)||'Project details',document.body.dataset.period==='night');
  }else{
   projectWindow.hide();
   restoreGallery(history.state?.deskWorks);
   if(!windowView.hidden)selected?.focus({preventScroll:true});
  }
  document.body.classList.toggle('portfolio-active',Boolean(entry));
  setSuspended(Boolean(entry));
  window.dispatchEvent(new CustomEvent('desk:portfolio',{detail:{active:Boolean(entry)}}));
 }
 function close(){
  if(closing)return;
  const entry=caseEntry();
  if(entry?.overDesk||entry?.overGallery){closing=true;history.back();return;}
  const state={...history.state};delete state.deskCase;
  history.replaceState(state,'',deskURL());
  syncWindow();
 }
 function openProject(link){
  if(projectWindow.open||closing||stage.dataset.diskSwapping==='true')return;
  historyRevision++;
  const path=link.pathname,scroll=feed()?.scrollTop||0;
  feed()?.scrollTo({top:scroll,behavior:'instant'});
  select(link);
  const state={...history.state,deskWorks:{room:captureRoom(),scroll,project:path}};
  history.replaceState(state,'',deskURL());
  history.pushState({...state,deskCase:{path,overDesk:true}},'',projectURL(path));
  syncWindow();
 }
 windowView.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest('a[data-open-project]');
  if(!link)return;
  event.preventDefault();
  openProject(link);
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!projectWindow.open)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(!event.repeat)close();
 },{capture:true});

 async function restore(){
  ready=true;
  const revision=++historyRevision;
  const query=new URLSearchParams(location.search);
  const id=query.get('project');
  const path=/^[1-9]$/.test(id||'')?deskProjectPath(Number(id)):null;
  const state={...history.state};
  if(path&&!state.deskCase){
   const room={...captureRoom(),archived:query.get('works')==='archive'};
   state.deskWorks={room,scroll:0,project:path};
   state.deskCase={path,overDesk:false};
  }
  if(state.deskWorks?.room)await restoreRoom(state.deskWorks.room).catch(error=>console.warn('Desk state could not be restored',error));
  if(revision!==historyRevision)return;
  history.replaceState(state,'',state.deskCase?projectURL(state.deskCase.path):deskURL());
  restoreGallery(state.deskWorks);
  syncWindow();
 }
 window.addEventListener('popstate',()=>{
  if(!ready)return;
  closing=false;
  historyRevision++;
  if(new URLSearchParams(location.search).has('view')){
   history.replaceState(history.state,'',caseEntry()?projectURL(caseEntry().path):deskURL());
  }
  syncWindow();
 });

 screen.dataset.portfolioMounted='true';
 return {restore};
}
