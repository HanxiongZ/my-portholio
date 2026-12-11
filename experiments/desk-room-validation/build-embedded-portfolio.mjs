import {build,normalizePath} from 'vite';
import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const workspace=normalizePath(fileURLToPath(new URL('../../',import.meta.url)));
const here=normalizePath(fileURLToPath(new URL('./',import.meta.url)));
const publishedAssets=process.argv.includes('--published-assets');
const thumbnails=here+(publishedAssets?'portfolio-thumbnails/':'generated/portfolio-thumbnails/');
const thumbs=['4ead9f2c0d38f2409fbfa5938ab918c3abfd6ecf.png','9b5361a5bb51f315ff390d2a3a392efc986f156f.png'];
if(!publishedAssets){
 await mkdir(thumbnails,{recursive:true});
 for(const name of thumbs){
  const input=workspace+'src/assets/'+name,output=thumbnails+name;
  const current=await stat(output).catch(()=>null);if(current&&current.mtimeMs>=(await stat(input)).mtimeMs)continue;
  await new Promise((resolve,reject)=>{const child=spawn('/opt/homebrew/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-vf','scale=1200:800:flags=lanczos','-frames:v','1',output],{stdio:['ignore','ignore','inherit']});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Thumbnail resize failed')));});
 }
}
await build({root:workspace,configFile:workspace+'vite.config.ts',base:'/portfolio/',logLevel:'warn',build:{outDir:here+'dist/portfolio',emptyOutDir:true,copyPublicDir:!publishedAssets},plugins:[{
 name:'local-desk-embedding',enforce:'pre',
 transformIndexHtml(html){return html.replace(/<script\b[^>]*src="https:\/\/(?:www\.googletagmanager\.com|mcp\.figma\.com)[^"]*"[^>]*><\/script>/g,'').replace(/<script>\s*window\.dataLayer[\s\S]*?<\/script>/g,'').replace('<head>','<head><script src="/cv-focus/portfolio-bridge.js"></script>');},
 transform(code,id){
  const path=id.split('?')[0];if(!path.startsWith(workspace+'src/'))return;
  if(path===workspace+'src/components/portfolio/projectImages.ts')for(const name of thumbs)code=code.replace('figma:asset/'+name,thumbnails+name);
  code=code.replaceAll('loading="eager"','loading="lazy"').replaceAll('preload="auto"','preload="none"');
  if(path.endsWith('/ImageWithFallback.tsx'))code=code.replace('<img src={src}','<img loading="lazy" decoding="async" src={src}');
  if(path.endsWith('/StarField.tsx')){
   code=code.replace('animationFrameId = requestAnimationFrame(render);',"if (!['small','flight'].includes(document.documentElement.dataset.deskMode || '') && !document.hidden) animationFrameId = requestAnimationFrame(render);");
   code=code.replace('    render();\n\n    return () => {',"    const wakeDesk = () => { cancelAnimationFrame(animationFrameId); render(); };\n    window.addEventListener('desk:mode', wakeDesk);\n    document.addEventListener('visibilitychange', wakeDesk);\n    render();\n\n    return () => {\n        window.removeEventListener('desk:mode', wakeDesk);\n        document.removeEventListener('visibilitychange', wakeDesk);");
  }
  if(path.endsWith('/Project3_CoActOriginal.tsx')){
   const first=code.indexOf('    if ((window as any).YT?.Player) {'),last=code.indexOf('    return () => { ytPlayer.current?.destroy?.(); };',first);
   if(first<0||last<0)throw Error('Embedded concept-video effect changed; review its lazy loading hook');
   const load=code.slice(first,last);
   code=code.slice(0,first)+`    let disposed = false, started = false;
    const loadNearVideo = () => {
      const box = ytContainerRef.current?.getBoundingClientRect();
      if (disposed || started || !box || document.documentElement.dataset.deskMode !== 'full' || box.top > innerHeight + 300 || box.bottom < -300) return;
      started = true;
${load}
    };
    const visibility = new IntersectionObserver(loadNearVideo, {rootMargin: '300px'});
    if (ytContainerRef.current) visibility.observe(ytContainerRef.current);
    const updateDeskVideo = () => { if (document.documentElement.dataset.deskMode !== 'full') ytPlayer.current?.pauseVideo?.(); else loadNearVideo(); };
    window.addEventListener('desk:mode', updateDeskVideo);
    loadNearVideo();
    return () => { disposed = true; visibility.disconnect(); window.removeEventListener('desk:mode', updateDeskVideo); if ((window as any).onYouTubeIframeAPIReady === initPlayer) (window as any).onYouTubeIframeAPIReady = undefined; ytPlayer.current?.destroy?.(); };`+code.slice(last+'    return () => { ytPlayer.current?.destroy?.(); };'.length);
   code=code.replace('      if (!ytContainerRef.current) return;','      if (disposed || !ytContainerRef.current) return;');
  }
  return {code,map:null};
 }
}]});
await mkdir(here+'dist/cv-focus',{recursive:true});
await writeFile(here+'dist/cv-focus/portfolio-bridge.js',await readFile(here+'cv-focus/portfolio-bridge.js'));
console.log('Embedded original portfolio built locally at /portfolio/ (source website unchanged).');
