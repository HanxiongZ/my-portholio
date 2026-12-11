import {FOCUS_DURATION_MS} from '../focus-motion.js';

export const FINAL_MOTION_FPS=60;

export function finalMotionFile(stem){
 return stem+'-60fps.mp4';
}

export const CV_ENTRY_VIDEO={
 file:finalMotionFile('cv-in'),
 fps:FINAL_MOTION_FPS,
 duration:1.1,
 motionStart:1/30,
 motionDuration:1,
 endpointSettle:1/30
};

export function finalFocusTiming(subject,direction,source){
 if(subject==='cv'&&direction==='in')return CV_ENTRY_VIDEO;
 const duration=FOCUS_DURATION_MS/1000;
 const scale=duration/source.duration;
 return {
  file:finalMotionFile(subject+'-'+direction),
  duration,
  motionStart:source.motionStart*scale,
  motionDuration:source.motionDuration*scale,
  endpointSettle:source.endpointSettle*scale
 };
}
