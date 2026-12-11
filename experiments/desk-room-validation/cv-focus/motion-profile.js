// Opt-in developer instrumentation. No observer or RAF is installed normally.
export const profiling=new URLSearchParams(location.search).get('profile')==='1';
export const recordPaint=profiling?start=>performance.measure('desk-motion-paint',{start,end:performance.now()}):()=>{};
if(profiling){
 const output=document.createElement('script');output.type='application/json';output.id='motion-profile-results';document.body.append(output);
 const records=[];let current=null,raf=0;
 const percentile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:0;
 function report(){output.dataset.active=current?.name||'idle';output.textContent=JSON.stringify({viewport:[innerWidth,innerHeight,devicePixelRatio],visibility:document.visibilityState,records:records.map(r=>({name:r.name,durationMs:r.end?r.end-r.start:null,frames:r.intervals.length,medianMs:percentile(r.intervals,.5),p95Ms:percentile(r.intervals,.95),maxMs:Math.max(0,...r.intervals),over33ms:r.intervals.filter(v=>v>33.4).length,over50ms:r.intervals.filter(v=>v>50).length,paintMedianMs:percentile(r.paint,.5),paintMaxMs:Math.max(0,...r.paint),longTasks:r.longTasks,longAnimationFrames:r.loaf,heapMiB:r.heap}))});}
 function frame(now){if(!current)return;if(current.last)current.intervals.push(now-current.last);current.last=now;raf=requestAnimationFrame(frame);}
 function finish(){if(!current)return;current.end=performance.now();current.heap=performance.memory?performance.memory.usedJSHeapSize/1024**2:null;current=null;cancelAnimationFrame(raf);report();setTimeout(report,180);}
 function begin(name){finish();current={name,start:performance.now(),end:0,last:0,intervals:[],paint:[],longTasks:[],loaf:[]};records.push(current);if(records.length>20)records.shift();raf=requestAnimationFrame(frame);report();}
 const stage=document.querySelector('#stage');
 new MutationObserver(()=>{const mode=stage.dataset.computerMode;if(mode==='entering'||mode==='exiting')begin(mode);else if(current&&['entering','exiting'].includes(current.name))finish();}).observe(stage,{attributes:true,attributeFilter:['data-computer-mode']});
 stage.addEventListener('transitionrun',event=>{if(event.target===stage&&event.propertyName==='transform'&&!current)begin(stage.classList.contains('is-focused')?'shell-in':'shell-out');});
 for(const name of ['transitionend','transitioncancel'])stage.addEventListener(name,event=>{if(event.target===stage&&event.propertyName==='transform'&&current?.name.startsWith('shell'))finish();});
 for(const type of ['measure','longtask','long-animation-frame']){
  if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
  new PerformanceObserver(list=>{for(const e of list.getEntries()){
   const r=[...records].reverse().find(r=>e.startTime>=r.start&&(!r.end||e.startTime<r.end));if(!r)continue;
   if(type==='measure'&&e.name==='desk-motion-paint')r.paint.push(e.duration);
   else if(type==='longtask')r.longTasks.push({duration:e.duration,attribution:e.attribution?.map(a=>({name:a.name,container:a.containerType}))});
   else if(type==='long-animation-frame')r.loaf.push({duration:e.duration,blocking:e.blockingDuration,renderStart:e.renderStart,styleAndLayoutStart:e.styleAndLayoutStart,scripts:e.scripts?.map(s=>({url:s.sourceURL,function:s.sourceFunctionName,invoker:s.invoker,duration:s.duration,forcedStyleAndLayoutDuration:s.forcedStyleAndLayoutDuration}))});
  }if(!current)report();}).observe({type,buffered:false});
 }
 report();
}
