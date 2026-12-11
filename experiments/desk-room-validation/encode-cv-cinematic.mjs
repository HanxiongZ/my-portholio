import {spawn} from 'node:child_process';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('./',import.meta.url));
const current=process.argv.includes('--current');
const fullResolution=current&&process.argv.includes('--full-resolution');
const timingReview=current&&process.argv.includes('--timing-review');
const card=current&&process.argv.includes('--card');
const prefix=card?'card':'cv';
const pathFile=card?'card-camera-path.json':'camera-path.json';
const work=current?resolve(process.env.DESK_CURRENT_FRAMES??'/private/tmp/desk-current/render')+sep:root+'../../blender/cv-cinematic/';
const out=current?resolve(process.env.DESK_CURRENT_ASSETS??root+'dist/current-desk/assets')+sep:root+'dist/cv-focus/assets/';
const home=current?out+'noon.jpg':root+'dist/assets/noon.jpg';
const m=JSON.parse(await readFile(out+pathFile,'utf8'));
const nativeFrames=fullResolution||timingReview;
const sourceFPS=current&&!nativeFrames?15:30,outputFPS=nativeFrames?30:60;
const motionStart=timingReview?1/30:.2,motionDuration=timingReview?m.duration:1;
const duration=timingReview?(Math.round(motionDuration*30)+3)/30:Math.round(1.45*outputFPS)/outputFPS;
const endpointSettle=duration-motionStart-motionDuration;
const last=Math.round(motionDuration*sourceFPS);
const [width,height]=timingReview?[640,360]:[1920,1080];
const videoSize=`${width}:${height}`;
const readingCrop=`crop=${m.reading.width}:${m.reading.width*9/16}:0:0`;
const travelSize=nativeFrames?videoSize:current?'768:432':'960:540';
async function run(bin,args){await new Promise((resolve,reject)=>{const p=spawn(bin,args,{stdio:['ignore','inherit','inherit']});p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error(`${bin} exited ${code}`)));});}
for(let i=1;i<last;i++)await stat(work+'frames/'+String(i).padStart(4,'0')+'.png');
await stat(out+m.reading.file);
await run('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',home,'-vf',`scale=${travelSize}:flags=lanczos`,'-frames:v','1',work+'frames/0000.png']);
await run('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',out+m.reading.file,'-vf',`${readingCrop},scale=${travelSize}:flags=lanczos`,'-frames:v','1',work+'frames/'+String(last).padStart(4,'0')+'.png']);
const motionFilter=nativeFrames?'':'tpad=stop_mode=clone:stop=4,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,';
for(const [name,reverse]of [[`${prefix}-in.mp4`,false],[`${prefix}-out.mp4`,true]]){
 // Hold the matching home and reading images during the stationary handoffs.
 const endpoints=reverse?[2,1]:[1,2];
 const filters=[
  '[0:v]'+(reverse?'reverse,':'')+motionFilter+`tpad=start_mode=clone:start_duration=${motionStart}:stop_mode=clone:stop_duration=0.3,scale=${videoSize}:flags=lanczos,setsar=1[travel]`,
  `[1:v]scale=${videoSize}:flags=lanczos,setsar=1,format=yuva420p[home]`,
  `[2:v]${readingCrop},scale=${videoSize}:flags=lanczos,setsar=1,format=yuva420p[paper]`,
  `[${endpoints[0]===1?'home':'paper'}]fade=t=out:st=0:d=${motionStart}:alpha=1[start]`,
  `[${endpoints[1]===1?'home':'paper'}]fade=t=in:st=${motionStart+motionDuration}:d=${timingReview?endpointSettle:.25}:alpha=1[end]`,
  `[travel][start]overlay=shortest=1[a];[a][end]overlay=shortest=1,sidedata=mode=delete:type=ICC_PROFILE,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709,fps=${outputFPS}[v]`
 ].join(';');
 await run('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(sourceFPS),'-start_number','0','-i',work+'frames/%04d.png','-loop','1','-framerate',String(outputFPS),'-i',home,'-loop','1','-framerate',String(outputFPS),'-i',out+m.reading.file,'-filter_complex',filters,'-map','[v]','-t',String(duration),'-c:v','libx264','-preset','slow','-tune','fastdecode','-crf','15','-profile:v','high','-g',String(outputFPS),'-keyint_min',String(outputFPS/2),'-movflags','+faststart','-an','-color_primaries','bt709','-color_trc','iec61966-2-1','-colorspace','bt709','-color_range','tv',out+name]);
}
m.video={width,height,fps:outputFPS,renderFPS:sourceFPS,sourceFrames:last+1,duration,motionStart,motionDuration,endpointSettle,endpointDetail:'Stationary endpoints blended into encoded lead/tail',interpolation:nativeFrames?'Native Cycles frames':'FFmpeg motion-compensated interpolation of low-sample Cycles motion',codec:'H.264 high / fastdecode / yuv420p / CRF15',color:'BT.709 primaries/matrix, sRGB transfer; limited YUV range'};
m.assets=await Promise.all([m.reading.file,`${prefix}-in.mp4`,`${prefix}-out.mp4`].map(async file=>({file,bytes:(await stat(out+file)).size})));
await writeFile(out+pathFile,JSON.stringify(m,null,2));
console.log(`${prefix.toUpperCase()} render assets encoded:`,m.assets);
