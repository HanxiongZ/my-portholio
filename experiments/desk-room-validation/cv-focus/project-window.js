export function mountProjectWindow({onClose,onNavigate}) {
 const dialog=document.createElement('dialog');
 dialog.className='desk-case-window';
 const close=document.createElement('button');
 close.className='desk-case-close';
 close.type='button';
 close.setAttribute('aria-label','Close project');
 close.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
 dialog.append(close);
 document.body.append(dialog);

 let frame,startedOutside=false;
 const outside=event=>{
  const {left,right,top,bottom}=dialog.getBoundingClientRect();
  return event.target===dialog&&(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom);
 };
 close.addEventListener('click',onClose);
 dialog.addEventListener('cancel',event=>{event.preventDefault();onClose();});
 dialog.addEventListener('pointerdown',event=>{startedOutside=event.button===0&&outside(event);});
 dialog.addEventListener('pointercancel',()=>{startedOutside=false;});
 dialog.addEventListener('click',event=>{if(startedOutside&&outside(event))onClose();startedOutside=false;});
 window.addEventListener('message',event=>{
  if(!dialog.open||event.origin!==location.origin||event.source!==frame?.contentWindow)return;
  if(event.data?.type==='desk:case-close')onClose();
  if(event.data?.type==='desk:case-route')onNavigate(event.data.path);
 });

 return {
  get open(){return dialog.open;},
  show(path,title,dark){
   const url=new URL(path,location.origin);
   url.searchParams.set('desk','case');
   if(dark)url.searchParams.set('theme','dark');
   dialog.setAttribute('aria-label',title);
   dialog.dataset.theme=dark?'dark':'light';
   frame?.remove();
   frame=document.createElement('iframe');
   frame.className='desk-case-content';
   frame.title=title;
   frame.src=url.href;
   dialog.prepend(frame);
   if(!dialog.open)dialog.showModal();
   close.focus({preventScroll:true});
  },
  updateTitle(title){
   dialog.setAttribute('aria-label',title);
   if(frame)frame.title=title;
  },
  hide(){
   if(dialog.open)dialog.close();
   const old=frame;
   frame=null;startedOutside=false;
   if(old)(self.requestIdleCallback?requestIdleCallback(()=>old.remove(),{timeout:1000}):setTimeout(()=>old.remove(),200));
  },
 };
}
