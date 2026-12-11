import {execFile,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {rename,rm,stat} from 'node:fs/promises';
import {promisify} from 'node:util';
import {CV_ENTRY_VIDEO,FINAL_MOTION_FPS,finalFocusTiming,finalMotionFile} from './cv-focus/final-motion-video.js';

const encode=promisify(execFile);
const FFPROBE='/opt/homebrew/bin/ffprobe';
const FFMPEG='/opt/homebrew/bin/ffmpeg';

function probe(file){
 const options=[
  '-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration',
  '-of','json',file.pathname
 ];
 return JSON.parse(execFileSync(FFPROBE,options,{encoding:'utf8',stdio:['ignore','pipe','pipe']})).streams[0];
}

function matches(file,source,frames){
 try{
  const stream=probe(file);
  return stream.codec_name==='h264'&&stream.width===source.width&&stream.height===source.height&&
   stream.avg_frame_rate===FINAL_MOTION_FPS+'/1'&&Number(stream.nb_frames)===frames&&
   Math.abs(Number(stream.duration)-frames/FINAL_MOTION_FPS)<.001;
 }catch{return false;}
}

function clipPlan(stem,source,timings){
 const [subject,direction]=stem.split('-');
 const sourceFPS=30;
 if(source.avg_frame_rate!==sourceFPS+'/1')throw Error('Expected the original 30 fps render: '+stem);
 const frames=Number(source.nb_frames);
 const duration=frames/sourceFPS;
 if(!Number.isInteger(frames)||frames<=0)throw Error('Missing source frame count: '+stem);
 if(subject==='swap')return {duration,crf:'16',filters:['setpts=PTS-STARTPTS','tpad=stop_mode=clone:stop=3']};

 const timing=timings[subject];
 if(Math.round(timing.duration*sourceFPS)!==frames)throw Error('Unexpected source duration: '+stem);
 const target=finalFocusTiming(subject,direction,timing);
 if(target===CV_ENTRY_VIDEO){
  const start=Math.round((timing.motionStart-target.motionStart)*sourceFPS);
  const end=start+Math.round(target.duration*sourceFPS);
  if(timing.motionDuration!==target.motionDuration||start<0||end>frames){
   throw Error('The rendered CV entry does not match the approved timing');
  }
  return {duration:target.duration,crf:'13',filters:[
   `trim=start_frame=${start}:end_frame=${end}`,'setpts=PTS-STARTPTS','tpad=stop_mode=clone:stop=3'
  ]};
 }
 // Bake the old browser playback-rate multiplier into the clip. This keeps
 // the original wall-clock timing and endpoint handoffs at normal 60 Hz playback.
 return {duration:target.duration,crf:'15',filters:[
  'setpts=PTS-STARTPTS','tpad=stop_mode=clone:stop=3','settb=AVTB',
  `setpts=PTS*${target.duration}/${duration}`
 ]};
}

async function encodeClip(root,period,stem,timings){
 const directory=`final/${period}/`;
 const file=directory+finalMotionFile(stem);
 const input=new URL(directory+stem+'.mp4',root);
 const output=new URL(file,root);
 const source=probe(input);
 const {duration,crf,filters}=clipPlan(stem,source,timings);
 const frames=Math.round(duration*FINAL_MOTION_FPS);
 const [original,existing]=await Promise.all([stat(input),stat(output).catch(()=>null)]);
 if(existing&&existing.mtimeMs>=original.mtimeMs&&matches(output,source,frames))return file;

 const pending=new URL(directory+randomUUID()+'.pending.mp4',root);
 const interpolation=`minterpolate=fps=${FINAL_MOTION_FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`;
 try{
  await encode(FFMPEG,['-hide_banner','-loglevel','error','-y','-threads','2','-i',input.pathname,
   '-filter_threads','1','-vf',[...filters,interpolation].join(','),'-frames:v',String(frames),
   '-an','-c:v','libx264','-threads','3','-preset','medium','-tune','fastdecode','-crf',crf,'-pix_fmt','yuv420p',
   '-color_primaries','bt709','-color_trc','iec61966-2-1','-colorspace','bt709','-color_range','tv',
   '-movflags','+faststart',pending.pathname]);
  if(!matches(pending,source,frames))throw Error('Incorrect 60 fps render: '+file);
  await rename(pending,output);
  console.log('Built 60 fps',period,stem);
  return file;
 }finally{await rm(pending,{force:true});}
}

export async function encodeFinalMotion(root,periods,timings){
 const stems=['cv-in','cv-out','card-in','card-out','swap-archive','swap-selected'];
 const files=[];
 for(const period of periods){
  for(let index=0;index<stems.length;index+=2){
   const results=await Promise.allSettled(stems.slice(index,index+2).map(stem=>encodeClip(root,period,stem,timings)));
   for(const result of results){
    if(result.status==='rejected')throw result.reason;
    files.push(result.value);
   }
  }
 }
 return files;
}
