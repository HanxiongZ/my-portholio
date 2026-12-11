import source from './figma-welcome-motion.json';

// Figma 3514:237, joined to get_motion_context by exact node IDs. The source
// loops; the user requested one complete 8-second timeline, then the work menu.
const cohort=source.timelineCohorts[0];
const nodes=new Map(source.nodes.map(node=>[node.nodeId,node]));
const seconds=milliseconds=>`${milliseconds/1000}s`;
const curve=easing=>{const {x1,y1,x2,y2}=easing.value;return `cubic-bezier(${x1},${y1},${x2},${y2})`;};

function animatedText(text,nodeId){
 const node=nodes.get(nodeId),element=document.createElement('p');
 element.className='welcome-text';element.dataset.nodeId=nodeId;
 const segments=[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(text)].map(part=>part.segment);
 const count=segments.filter(character=>!/^\s+$/u.test(character)).length;
 for(const track of node.textAnimations){
   if(track.grouping!=='CHARACTER_NO_WHITESPACE'||track.groupCount!==count)throw Error('Figma welcome character groups changed');
 }
 let index=0;
 for(const character of segments){
   if(/^\s+$/u.test(character)){element.append(document.createTextNode(character));continue;}
   const span=document.createElement('span');span.className='welcome-character';span.textContent=character;span.dataset.characterIndex=String(index);
   const enter=node.textAnimations.find(track=>track.animationDirection==='in');
   const leave=node.textAnimations.find(track=>track.animationDirection==='out');
   const animation=(track,name)=>{const timing=track.derivedTimingInfo,position=track.order==='RIGHT_LEFT'?count-1-index:index;return `${name} ${seconds(timing.groupDurationMs)} ${curve(track.easing)} ${seconds(timing.startMs+position*timing.staggerStepMs)} 1 ${name==='welcome-character-in'?'both':'forwards'}`;};
   span.style.setProperty('--welcome-character-motion',[animation(enter,'welcome-character-in'),...(leave?[animation(leave,'welcome-character-out')]:[])].join(', '));
   span.style.transformOrigin=`${node.transformOrigin.x*100}% ${node.transformOrigin.y*100}%`;
   element.append(span);index++;
 }
 return element;
}

export function mountScreenWelcome(screen){
 if(!screen||screen.dataset.welcomeState)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 screen.dataset.welcomeSource=source.source.nodeId;screen.dataset.welcomeDuration=String(cohort.durationMs);
 if(reduced.matches||document.querySelector('#motion')?.getAttribute('aria-pressed')==='false'){screen.dataset.welcomeState='reduced';return;}

 const welcome=document.createElement('div');welcome.className='screen-welcome';welcome.dataset.nodeId=source.source.nodeId;
 welcome.setAttribute('role','button');welcome.tabIndex=0;welcome.setAttribute('aria-label',"Hello. I'm Hanxiong Zhang. Skip introduction and view selected work");
 const frame=document.createElement('div');frame.className='welcome-design-frame';frame.setAttribute('aria-hidden','true');
 const hello=document.createElement('div');hello.className='welcome-hello-sequence';hello.dataset.nodeId='3521:89';
 hello.append(animatedText('Hello','3514:475'));frame.append(hello,animatedText("I'm Hanxiong Zhang",'3510:303'));welcome.append(frame);
 const menu=[...screen.children].map(element=>({element,inert:element.inert}));
 for(const {element}of menu)element.inert=true;
 screen.dataset.welcomeState='playing';screen.dataset.welcomePhase='waiting';screen.setAttribute('aria-busy','true');screen.append(welcome);
 const lifecycle=new AbortController(),events={signal:lifecycle.signal};let done=false,raf=0;
 const resize=new ResizeObserver(()=>{const scale=Math.min(screen.clientWidth*.88/source.design.width,screen.clientHeight*.8/source.design.height);frame.style.setProperty('--welcome-scale',String(scale));});resize.observe(screen);
 function finish(reason='complete'){
   if(done)return;done=true;cancelAnimationFrame(raf);resize.disconnect();lifecycle.abort();
   const hadFocus=welcome.contains(document.activeElement);welcome.remove();for(const {element,inert}of menu)element.inert=inert;
   screen.dataset.welcomeState=reason;screen.dataset.welcomePhase='menu';screen.removeAttribute('aria-busy');
   if(hadFocus)screen.querySelector('button:not([hidden])')?.focus({preventScroll:true});
 }
 welcome.addEventListener('click',()=>finish('skipped'),events);
 welcome.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();finish('skipped');}},events);
 welcome.addEventListener('animationend',event=>{if(event.target===hello&&event.animationName==='kf_3521_89_opacity_0')finish();},events);
 welcome.addEventListener('animationstart',event=>{const node=event.target.closest('[data-node-id]')?.dataset.nodeId;if(event.animationName==='welcome-character-out')screen.dataset.welcomePhase='hello-out';else if(event.animationName==='welcome-character-in')screen.dataset.welcomePhase=node==='3510:303'?'introduction':'hello';},events);
 document.addEventListener('click',event=>{
   if(welcome.contains(event.target))return;
   if(event.target.closest('#motion')&&document.querySelector('#motion').getAttribute('aria-pressed')==='true'){finish('reduced');return;}
   if(event.target.closest('[data-action="work"]'))finish('interacted');
 },{...events,capture:true});
 document.addEventListener('visibilitychange',()=>welcome.classList.toggle('is-paused',document.hidden),events);
 reduced.addEventListener('change',()=>{if(reduced.matches)finish('reduced');},events);
 window.addEventListener('pagehide',()=>finish('skipped'),events);
 window.addEventListener('desk:openportfolio',()=>finish('skipped'),events);
 raf=requestAnimationFrame(()=>{if(done)return;welcome.classList.toggle('is-paused',document.hidden);welcome.classList.add('is-running');screen.dataset.welcomeStartedAt=String(performance.now());});
}
