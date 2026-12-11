import assert from 'node:assert/strict';
import {advanceSpring,immersionPose,fitPage} from './computer-motion.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} should equal ${b}`);
for(const view of [{width:1440,height:900},{width:1920,height:1080},{width:2560,height:1080}])for(const near of [1,2]){
 const stageWidth=Math.max(view.width,view.height*16/9),stageHeight=stageWidth*9/16;
 const start={left:(view.width-stageWidth)/2+stageWidth*.4002,top:(view.height-stageHeight)/2+stageHeight*.3705,width:stageWidth*.1994,height:stageHeight*.259};
 start.left=view.width/2+(start.left-view.width/2)*near;start.top=view.height/2+(start.top-view.height/2)*near;start.width*=near;start.height*=near;
 const first=immersionPose(start,view,0),last=immersionPose(start,view,1);
 for(const key of ['left','top','width','height'])close(first[key],start[key]);
 close(first.room.scale,1);close(first.room.tx,0);close(first.room.ty,0);
 close(last.left,0);close(last.top,0);close(last.width,view.width);close(last.height,view.height);close(last.glass,0);close(last.radiusX,0);close(last.radiusY,0);
 for(const progress of [0,.1,.35,.64,.8,.95,1]){
  const pose=immersionPose(start,view,progress),fit=fitPage(pose,view);
  assert.ok(fit.scale>0&&fit.x>=-1e-8&&fit.y>=-1e-8);
  assert.ok(view.width*fit.scale<=pose.width+1e-8&&view.height*fit.scale<=pose.height+1e-8,'The live page must fit without cropping UI');
  if(progress<=.64){close(pose.left,start.left*pose.room.scale+pose.room.tx);close(pose.top,start.top*pose.room.scale+pose.room.ty);close(pose.width,start.width*pose.room.scale);close(pose.height,start.height*pose.room.scale);}
 }
 const fullFit=fitPage(last,view);close(fullFit.scale,1);close(fullFit.x,0);close(fullFit.y,0);
 assert.ok(start.width*last.room.scale>=view.width-1e-8&&start.height*last.room.scale>=view.height-1e-8,'The room camera must approach enough to fill the viewport with physical glass');
}
function run(fps,seconds,target,initial={value:0,velocity:0}){let state=initial;for(let i=0;i<fps*seconds;i++){const next=advanceSpring(state,target,1/fps);assert.ok(next.value>=-1e-9&&next.value<=1+1e-9,'Camera must not overshoot either endpoint');state=next;}return state;}
const sixty=run(60,.5,1),oneTwenty=run(120,.5,1);close(sixty.value,oneTwenty.value);close(sixty.velocity,oneTwenty.velocity);
const flight=run(60,.2,1),reversed=advanceSpring(flight,0,1/60);
assert.ok(flight.velocity>0&&reversed.velocity>0&&reversed.velocity<flight.velocity,'A reversal must decelerate existing velocity rather than snap its direction');
const returned=run(120,2,0,flight);assert.ok(returned.value<1e-7&&Math.abs(returned.velocity)<1e-6);
const stopped=advanceSpring(flight,0,-1);close(stopped.value,flight.value);close(stopped.velocity,flight.velocity);
console.log('PASS: home/near glass attachment, full-window endpoints, uncropped constant-viewport page fit, shared camera/aperture geometry, refresh-rate independence and velocity-continuous reversal.');
