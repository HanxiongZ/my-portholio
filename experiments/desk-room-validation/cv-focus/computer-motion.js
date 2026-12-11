import {focusEase} from '../focus-motion.js';
export const clamp=value=>Math.max(0,Math.min(1,value));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
const smoother=focusEase;

// Exact critically damped spring step. Retargeting preserves both position and
// velocity; all room/aperture/glass properties share this one clock.
export function advanceSpring(state,target,seconds,frequency=11){
 const dt=Math.max(0,Math.min(.064,seconds)),offset=state.value-target,c=state.velocity+frequency*offset,decay=Math.exp(-frequency*dt);
 return {value:target+(offset+c*dt)*decay,velocity:(state.velocity-frequency*c*dt)*decay};
}

export function immersionPose(start,view,progress){
 const p=clamp(progress),cover=Math.max(view.width/start.width,view.height/start.height),scale=mix(1,cover,p);
 const tx=(view.width/2-(start.left+start.width/2)*cover)*p,ty=(view.height/2-(start.top+start.height/2)*cover)*p;
 const physical={left:start.left*scale+tx,top:start.top*scale+ty,width:start.width*scale,height:start.height*scale};
 // Initially the aperture is exactly attached to the real glass. Only after
 // approaching it do its edges resolve into the browser viewport.
 const edge=smooth((p-.64)/.36);
 return {
  left:mix(physical.left,0,edge),top:mix(physical.top,0,edge),width:mix(physical.width,view.width,edge),height:mix(physical.height,view.height,edge),
  radiusX:start.width*.074*scale*(1-edge),radiusY:start.height*.106*scale*(1-edge),glass:1-edge,
  room:{scale,tx,ty},controls:smooth((p-.72)/.28)
 };
}

export function fitPage(aperture,view){
 const scale=Math.min(aperture.width/view.width,aperture.height/view.height);
 return {scale,x:(aperture.width-view.width*scale)/2,y:(aperture.height-view.height*scale)/2};
}

// Keep the gallery physically attached until even the rounded glass corners
// are outside the viewport. Only then resolve its aperture into a reading view.
export function nativeFocusPose(start,view,progress){
 const p=clamp(progress),handoff=.8,approach=smoother(p/handoff);
 const endScale=Math.max(view.width/(start.width*(1-2*.074)),view.height/(start.height*(1-2*.106)))*1.04;
 // Ease perceived zoom (log scale), with zero velocity and acceleration at
 // both ends. Centre travel uses the same curve, rather than a scale jump.
 const scale=Math.exp(Math.log(endScale)*approach);
 const cx=start.left+start.width/2,cy=start.top+start.height/2;
 const tx=mix(cx,view.width/2,approach)-cx*scale;
 const ty=mix(cy,view.height/2,approach)-cy*scale;
 const physical={left:start.left*scale+tx,top:start.top*scale+ty,width:start.width*scale,height:start.height*scale};
 const unfold=smoother((p-handoff)/(1-handoff));
 return {
  portal:p>=handoff,physical,
  left:mix(physical.left,0,unfold),top:mix(physical.top,0,unfold),width:mix(physical.width,view.width,unfold),height:mix(physical.height,view.height,unfold),
  radiusX:start.width*.074*scale*(1-unfold),radiusY:start.height*.106*scale*(1-unfold),
  glass:1-unfold,controls:unfold,room:{scale,tx,ty}
 };
}
