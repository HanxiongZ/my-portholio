import {FOCUS_DURATION_MS,focusEase} from './focus-motion.js';
import {WebGLRenderer,Scene,PerspectiveCamera,Matrix4,Vector2,Vector3,Vector4,ShaderMaterial,TextureLoader,SRGBColorSpace,NoToneMapping,DoubleSide,LinearFilter,LinearMipmapLinearFilter} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {LIGHTING_KEYS,LIGHTING_ASSETS,lightingKey} from './lighting-presets.js';
import {loadSceneLayout,placeDisplay} from './scene-layout.js';
import {readingFrame} from './reading-view.js';
import {currentRoomStill,finalMedia,hasFinalMotion} from './final-media.js';
import {addDetailProjection} from './sticker-projection.js';

// Stage size for the current frame: measured once, then reused until the frame's callback ends.
const frameSizes=new Map();
export function frameStageSize(stage){
  let size=frameSizes.get(stage);
  if(!size){size=[stage.clientWidth,stage.clientHeight];if(!frameSizes.size)queueMicrotask(()=>frameSizes.clear());frameSizes.set(stage,size);}
  return size;
}

export async function createRoom({canvas,stage,screen,clock,layout,onReady,initialLighting='noon',memoryProfile='default',syncObjectOutlines,currentObjects=false}){
  const began=performance.now();
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  const basePixelRatio=Math.min(devicePixelRatio,2);
  renderer.setPixelRatio(basePixelRatio);renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=NoToneMapping;
  const scene=new Scene(),camera=new PerspectiveCamera(),loader=new TextureLoader();
  const metadata=layout||await loadSceneLayout();
  const roomImage=(key,archive=false)=>currentObjects
    ?currentRoomStill(key,archive)
    :archive?'./assets/'+key+'-archive.jpg':LIGHTING_ASSETS[key];
  const [model,initialTexture]=await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/desk-room.glb'),loader.loadAsync(roomImage(initialLighting))]);
  function prepare(texture){
    texture.colorSpace=SRGBColorSpace;texture.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
    texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter;texture.generateMipmaps=true;return texture;
  }
  prepare(initialTexture);camera.position.fromArray(metadata.camera.position);camera.quaternion.fromArray(metadata.camera.quaternion);camera.projectionMatrix.fromArray(metadata.camera.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
  syncObjectOutlines?.(camera);
  const basePosition=camera.position.clone(),baseQuaternion=camera.quaternion.clone(),baseProjection=camera.projectionMatrix.clone(),crop=new Matrix4();
  let focusFlight=null;
  const originalVP=new Matrix4().multiplyMatrices(baseProjection,camera.matrixWorldInverse);
  const textureNames=['uMorning','uNoon','uEvening','uNightOn','uNightOff'];
  const targetWeights=LIGHTING_KEYS.map(key=>key===initialLighting?1:0);
  const uniforms={uWeights:{value:[...targetWeights]},...Object.fromEntries(textureNames.map(name=>[name,{value:initialTexture}]))};
  const detailLayers = currentObjects ? [
    {label:'Sticker',file:'stickers.png',homeFile:'stickers-home.png',keys:document.body.dataset.stickerDetail},
    {label:'WallPhoto',file:'wall-photos.png',keys:document.body.dataset.wallPhotoDetail}
  ].map(({label,file,homeFile,keys})=>{
    const indices=(keys??'').split(' ').filter(Boolean).map(key=>LIGHTING_KEYS.indexOf(key));
    const maps=new Map(), homeMaps=new Map(), pending=new Map(), ready={value:[0,0,0,0,0]};
    if(indices.length){
      uniforms['u'+label+'Ready']=ready;
      for(const index of indices)uniforms['u'+label+index]={value:initialTexture};
    }
    function load(key,home=false){
      const index=LIGHTING_KEYS.indexOf(key);
      const source=home?homeFile:file;
      const cache=home?homeMaps:maps;
      if(!source||!indices.includes(index)||cache.has(key))return;
      const id=finalMedia(key,source);
      if(!pending.has(id))pending.set(id,loader.loadAsync(id).then(image=>{
        cache.set(key,prepare(image));
      }).catch(error=>console.warn(source+' unavailable',error)).finally(()=>pending.delete(id)));
      return pending.get(id);
    }
    function show(focused){
      for(const index of indices){
        const key=LIGHTING_KEYS[index];
        const texture=(focused?maps.get(key):null)||homeMaps.get(key);
        uniforms['u'+label+index].value=texture||initialTexture;
        ready.value[index]=Number(Boolean(texture));
      }
    }
    return {label,indices,maps,homeMaps,load,show};
  }) : [];
  const stickerLayer=detailLayers.find(layer=>layer.label==='Sticker');
  const wallPhotoFocus={value:0};
  if(detailLayers.some(layer=>layer.label==='WallPhoto'&&layer.indices.length))uniforms.uWallPhotoFocus=wallPhotoFocus;
  const contactMap={value:initialTexture},contactMix={value:0};
  if(currentObjects)Object.assign(uniforms,{uContactMap:contactMap,uContactMix:contactMix});
  const inkMap={value:initialTexture},inkGain={value:0},inkRect={value:new Vector4()};
  const vistaClock={value:0};
  let inkTexture=null,inkTarget=0,inkWantedURL='',inkFlight=null;
  const buttonTextures=new Map(),buttonPending=new Map();
  if(currentObjects)Object.assign(uniforms,{uCVInkMap:inkMap,uCVInkGain:inkGain,uCVInkRect:inkRect,uVistaClock:vistaClock});
  function animateButtonHover(){
    const to=inkTexture?inkTarget:0;
    inkFlight=Math.abs(to-inkGain.value)>.001?{from:inkGain.value,to,start:performance.now()}:null;
    if(!inkFlight)inkGain.value=to;
    requestRender();
  }
  function loadDownloadButtonTexture(url){
    if(buttonTextures.has(url))return Promise.resolve(buttonTextures.get(url));
    if(!buttonPending.has(url))buttonPending.set(url,loader.loadAsync(url).then(texture=>{
      texture.colorSpace=SRGBColorSpace;
      texture.minFilter=texture.magFilter=LinearFilter;texture.generateMipmaps=false;
      renderer.initTexture(texture);
      buttonTextures.set(url,texture);return texture;
    }).finally(()=>buttonPending.delete(url)));
    return buttonPending.get(url);
  }
  function setDownloadButtonHover(strength,config){
    if(!currentObjects)return;
    inkTarget=strength;
    if(strength){
      const url=config.variants[currentLight]||config.variants.noon;
      if(inkWantedURL!==url){inkWantedURL=url;inkTexture=null;inkGain.value=0;}
      const install=texture=>{
        if(inkWantedURL!==url)return;
        inkTexture=texture;inkMap.value=texture;inkRect.value.fromArray(config.textureRect);animateButtonHover();
      };
      if(buttonTextures.has(url))install(buttonTextures.get(url));
      else loadDownloadButtonTexture(url).then(install).catch(error=>console.warn('Printed button hover unavailable',error));
    }
    animateButtonHover();
  }
  const paperLabels=Object.keys(metadata.paperMaterials||{}),paperUniforms={},paperTextures=new Map();
  const compact=memoryProfile==='compact',pendingPaper=new Map();let paperRequest=0;
  async function loadPaper(label,key,detail=compact?'home':'full'){
    const id=`${label}:${key}:${detail}`;if(paperTextures.has(id))return paperTextures.get(id);
    const path=detail==='home'?`/cv-focus/assets/paper-${label}-${key}-home.png`:`./assets/paper-${label}-${key}.png`;
    if(!pendingPaper.has(id))pendingPaper.set(id,loader.loadAsync(path).then(value=>{const texture=prepare(value);texture.flipY=false;paperTextures.set(id,texture);return texture;}).finally(()=>pendingPaper.delete(id)));
    return pendingPaper.get(id);
  }
  await Promise.all(paperLabels.map(async label=>{
    const texture=await loadPaper(label,initialLighting);paperUniforms[label]={uWeights:uniforms.uWeights,...Object.fromEntries(textureNames.map(name=>[name,{value:texture}]))};
  }));
  const textures=new Map([[initialLighting,initialTexture]]),pendingTextures=new Map(),retiring=new Set();
  function disposeRetired(){
    for(const texture of retiring){
      if(texture===initialTexture||textureNames.some((name,i)=>uniforms[name].value===texture&&targetWeights[i]===1))continue;
      for(const name of textureNames)if(uniforms[name].value===texture)uniforms[name].value=initialTexture;
      for(const [id,cached] of textures)if(cached===texture)textures.delete(id);
      texture.dispose();
    }
    retiring.clear();
  }let lightingRequest=0,meshCount=0,triangles=0;
  function dropDetail(){
    if(!compact)return;
    for(const [id,texture]of paperTextures){if(!id.endsWith(':full'))continue;
      const [label,key]=id.split(':'),home=paperTextures.get(`${label}:${key}:home`);
      if(home){for(const name of textureNames)if(paperUniforms[label][name].value===texture)paperUniforms[label][name].value=home;}
      texture.dispose();texture.image?.removeAttribute?.('src');paperTextures.delete(id);
    }
  }
  async function detailPaper(label){
    const request=++paperRequest;
    if(!compact)return;
    if(!paperLabels.includes(label)){if(!zooming)dropDetail();return;}
    dropDetail();
    const texture=await loadPaper(label,initialLighting,'full');
    if(request!==paperRequest){if(!reading)dropDetail();return;}
    const name=textureNames[LIGHTING_KEYS.indexOf(initialLighting)];paperUniforms[label][name].value=texture;requestRender();
  }
  const fragment=`uniform sampler2D uMorning;uniform sampler2D uNoon;uniform sampler2D uEvening;uniform sampler2D uNightOn;uniform sampler2D uNightOff;uniform float uWeights[5];varying vec4 vProjected;void main(){vec2 uv=vProjected.xy/vProjected.w*.5+.5;gl_FragColor=vec4(0.0);if(uWeights[0]>0.0)gl_FragColor+=texture2D(uMorning,uv)*uWeights[0];if(uWeights[1]>0.0)gl_FragColor+=texture2D(uNoon,uv)*uWeights[1];if(uWeights[2]>0.0)gl_FragColor+=texture2D(uEvening,uv)*uWeights[2];if(uWeights[3]>0.0)gl_FragColor+=texture2D(uNightOn,uv)*uWeights[3];if(uWeights[4]>0.0)gl_FragColor+=texture2D(uNightOff,uv)*uWeights[4];\n#include <colorspace_fragment>\n}`;
  let contactFragment=currentObjects?
    fragment.replace('uniform sampler2D uMorning;', 'uniform sampler2D uContactMap;uniform float uContactMix;uniform sampler2D uMorning;')
      .replace('#include <colorspace_fragment>',`if(uContactMix>0.0){
        vec2 p=(uv-vec2(.75,.0625))/.1875;
        vec2 edge=min(p,1.0-p);
        gl_FragColor=mix(gl_FragColor,texture2D(uContactMap,p),uContactMix*smoothstep(0.0,.09,min(edge.x,edge.y)));
      }
      #include <colorspace_fragment>`):fragment;
  if(currentObjects)contactFragment=contactFragment
    .replace('uniform sampler2D uMorning;','uniform float uVistaClock;uniform sampler2D uCVInkMap;uniform float uCVInkGain;uniform vec4 uCVInkRect;uniform sampler2D uMorning;')
    .replace('gl_FragColor=vec4(0.0);',`
      vec2 pinned=uv;
      float glazing=smoothstep(0.0,.009,uv.x)*(1.0-smoothstep(.057,.066,uv.x));
      if(uVistaClock>0.0&&glazing>0.0){
        float crowns=smoothstep(.655,.696,uv.y)*(1.0-smoothstep(.812,.89,uv.y));
        float river=smoothstep(.29,.352,uv.y)*(1.0-smoothstep(.519,.555,uv.y));
        float gust=.68*sin(uVistaClock*.88+uv.y*16.0)+.32*sin(uVistaClock*1.37+uv.x*40.0);
        uv.x+=glazing*(.0011*crowns*gust+.00082*river*sin(uv.y*86.0-uVistaClock*1.26));
        uv.y+=glazing*.0006*river*sin(uv.x*66.0+uv.y*28.0-uVistaClock*1.07);
      }
      gl_FragColor=vec4(0.0);
    `)
    .replace('#include <colorspace_fragment>',`if(uVistaClock>0.0&&glazing>0.0){
      vec2 gable=(pinned-vec2(.023,.623))/vec2(.007,.013);
      vec2 annex=(pinned-vec2(.044,.577))/vec2(.005,.010);
      vec2 reflection=(pinned-vec2(.023,.442))/vec2(.006,.061);
      float glow=exp(-dot(gable,gable))+0.6*exp(-dot(annex,annex))+0.45*exp(-dot(reflection,reflection));
      float flicker=.072*sin(uVistaClock*1.08)+.038*sin(uVistaClock*1.87+1.1);
      gl_FragColor.rgb*=1.0+glazing*(uWeights[3]+uWeights[4])*glow*flicker;
    }
    if(uCVInkGain>0.0){
      vec2 inkUV=(uv-uCVInkRect.xy)/uCVInkRect.zw;
      if(all(greaterThanEqual(inkUV,vec2(0.0)))&&all(lessThanEqual(inkUV,vec2(1.0))))
      {
        vec4 printedHover=texture2D(uCVInkMap,inkUV);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,printedHover.rgb,printedHover.a*uCVInkGain);
      }
    }
    #include <colorspace_fragment>`);
  model.scene.updateMatrixWorld(true);
  model.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;meshCount++;triangles+=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3;
    const label=paperLabels.find(name=>mesh.userData.category===`paper-${name}`);
    if(label&&!mesh.geometry.attributes.uv)throw new Error(`Missing printed-stock UV: ${label}`);
    mesh.material=new ShaderMaterial({
      uniforms:label?paperUniforms[label]:{...uniforms,uRestProjector:{value:new Matrix4().multiplyMatrices(originalVP,mesh.matrixWorld)}},
      vertexShader:label?'varying vec2 vPaperUV;void main(){vPaperUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}':'uniform mat4 uRestProjector;varying vec4 vProjected;void main(){vProjected=uRestProjector*vec4(position,1.0);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:label?fragment.replace('varying vec4 vProjected;','varying vec2 vPaperUV;').replace('vec2 uv=vProjected.xy/vProjected.w*.5+.5;','vec2 uv=vPaperUV;if(uv.x>1.5)uv=vec2(.015,.5);'):detailLayers.reduce((shader,layer)=>addDetailProjection(shader,textureNames,layer.indices,layer.label),contactFragment),
      side:DoubleSide,toneMapped:false
    });
  });scene.add(model.scene);
  const pointer=new Vector2(),current=new Vector2(),framing={scale:1,x:0,y:0};
  let enabled=true,motion=true,focused=false,reading=null,readingProgress=0,zooming=false,suspended=false,visible=!document.hidden,frame=0,lastTime=0,fps=0;
  let vistaTimer=0;
  let currentLight=initialLighting,contactDetail=null,contactRequest=0,roomVariant=false;
  let detailResolution=false,detailRevision=0,shellSettleTimer=0,stickerCloseup=false;
  async function syncContact(){
    const request=++contactRequest;
    if(!currentObjects||reading!=='contact'||hasFinalStill(currentLight)&&!hasFinalMotion(currentLight))return;
    const key=currentLight;
    if(contactDetail?.key===key){requestRender();return;}
    try{
      const texture=prepare(await loader.loadAsync(hasFinalMotion(key)?finalMedia(key,'contact.jpg'):'./assets/'+key+'-contact.jpg'));
      if(request!==contactRequest){texture.dispose();return;}
      contactDetail?.texture.dispose();
      contactDetail={key,texture};
      contactMap.value=texture;contactMix.value=0;requestRender();
    }catch(error){console.warn('Contact detail unavailable',error);}
  }
  const frameIntervals=[],anchors=Object.fromEntries(Object.entries(metadata.overlays||{}).map(([name,data])=>[name,data.corners.map(p=>new Vector3().fromArray(p))]));
  const dimensions=()=>({width:stage.clientWidth,height:stage.clientHeight,viewWidth:innerWidth,viewHeight:innerHeight});
  function syncOverlays(){
    const [width,height]=frameStageSize(stage);
    for(const [name,points] of Object.entries(anchors)){
      if(enabled&&!currentObjects&&((reading&&name!==reading)||(!reading&&zooming)))continue;
      const quad=enabled?points.map(point=>{const p=point.clone().project(camera);return[(p.x+1)/2,(1-p.y)/2];}):metadata.overlays[name].quad;
      placeDisplay(name==='clock'?clock:name==='screen'?screen:stage.querySelector(`[data-surface="${name}"]`),quad,width,height,name!=='screen');
    }
    syncObjectOutlines?.(camera);
  }
  function requestRender(){if(!frame&&enabled&&!suspended&&visible)frame=requestAnimationFrame(render);}
  const canAnimateVista=()=>currentObjects&&enabled&&motion&&visible&&!suspended&&!focused&&!reading&&!zooming;
  function idleVista(){
    if(vistaTimer||!canAnimateVista())return;
    // Repaint at a low cadence without remeasuring layout or reloading media.
    vistaTimer=setTimeout(()=>{
      vistaTimer=0;
      if(!canAnimateVista())return;
      if(!frame){vistaClock.value=(performance.now()*.001)%7200;renderer.render(scene,camera);}
      idleVista();
    },83);
  }
  function render(now){
    frame=0;
    vistaClock.value=canAnimateVista()?(now*.001)%7200:0;
    if(lastTime&&now-lastTime<250){frameIntervals.push(now-lastTime);if(frameIntervals.length>40)frameIntervals.shift();if(frameIntervals.length>=10)fps=1000/(frameIntervals.reduce((a,b)=>a+b,0)/frameIntervals.length);}
    const elapsedMs=lastTime?Math.max(0,now-lastTime):0;
    const dt=Math.min(.05,lastTime?(now-lastTime)/1000:1/60);lastTime=now;const factor=motion?1-Math.exp(-dt*7):1;
    const x=motion&&!focused&&!reading&&!zooming?pointer.x:0,y=motion&&!focused&&!reading&&!zooming?pointer.y:0;
    current.x+=(x-current.x)*factor;current.y+=(y-current.y)*factor;
    // Paper readability comes from its physical orientation. Reading only crops
    // the same original camera; it never changes materials, lights or exposure.
    camera.position.copy(basePosition);camera.position.x+=current.x*.0022;camera.position.y+=current.y*.0012;camera.quaternion.copy(baseQuaternion);camera.updateMatrixWorld();
    const target=readingFrame(metadata,reading,dimensions(),readingProgress);
    const photoTarget=reading==='wall-photos'?1:0;
    let difference=0;
    if(focusFlight){
      focusFlight.elapsed+=elapsedMs;
      const time=motion?Math.min(1,focusFlight.elapsed/FOCUS_DURATION_MS):1;
      const amount=focusEase(time),from=focusFlight.from;
      const scale=Math.exp(Math.log(from.scale)+(Math.log(target.scale)-Math.log(from.scale))*amount);
      // Interpolate the image centre, so a large scale change cannot bend
      // the camera path or move its target past the final position.
      for(const axis of ['x','y']){
        framing[axis]=(from[axis]/from.scale+(target[axis]/target.scale-from[axis]/from.scale)*amount)*scale;
      }
      framing.scale=scale;
      wallPhotoFocus.value=from.photoFocus+(photoTarget-from.photoFocus)*amount;
      if(time===1)focusFlight=null;
      else difference=1;
    }else{
      for(const key of ['scale','x','y']){
        framing[key]+=(target[key]-framing[key])*factor;
        difference=Math.max(difference,Math.abs(target[key]-framing[key])*(key==='scale'?Math.max(stage.clientWidth,stage.clientHeight):1));
      }
    }
    if(difference<.5){
      Object.assign(framing,{scale:target.scale,x:target.x,y:target.y});
      wallPhotoFocus.value=photoTarget;
      if(zooming){
        zooming=false;stage.dataset.zooming='false';
        if(!reading)dropDetail();
        if(!shellSettleTimer)queueMicrotask(refreshFocusDetail);
        window.dispatchEvent(new CustomEvent('desk:readingend',{detail:{reading}}));
      }
    }
    crop.identity();crop.elements[0]=crop.elements[5]=framing.scale;crop.elements[12]=2*framing.x/stage.clientWidth;crop.elements[13]=-2*framing.y/stage.clientHeight;
    camera.projectionMatrix.multiplyMatrices(crop,baseProjection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    let lightDifference=0;
    for(let i=0;i<5;i++){uniforms.uWeights.value[i]+=(targetWeights[i]-uniforms.uWeights.value[i])*factor;lightDifference+=Math.abs(targetWeights[i]-uniforms.uWeights.value[i]);}
    if(lightDifference<.001){uniforms.uWeights.value.splice(0,5,...targetWeights);if(retiring.size)disposeRetired();}
    if(inkFlight){
      const t=motion?Math.min(1,(now-inkFlight.start)/180):1;
      inkGain.value=inkFlight.from+(inkFlight.to-inkFlight.from)*(1-Math.pow(1-t,3));
      if(t===1)inkFlight=null;
    }
    const inkDifference=inkFlight?1:0;
    if(document.body.classList.contains('debug-mode')){
      stage.dataset.cameraPosition=camera.position.toArray().join(',');stage.dataset.cameraQuaternion=camera.quaternion.toArray().join(',');stage.dataset.realMaterialView='0';stage.dataset.renderMethod='blender-fixed';stage.dataset.readingScale=String(framing.scale);stage.dataset.readingOffset=framing.x+','+framing.y;stage.dataset.lightWeights=uniforms.uWeights.value.join(',');stage.dataset.pixelRatio=String(renderer.getPixelRatio());stage.dataset.paperFiltering='trilinear-mipmaps-anisotropy-'+Math.min(16,renderer.capabilities.getMaxAnisotropy());
    }
    const contactTarget=reading==='contact'&&contactDetail?.key===currentLight?1:0;
    contactMix.value+=(contactTarget-contactMix.value)*factor;
    const contactDifference=Math.abs(contactTarget-contactMix.value);
    if(contactDifference<.002){
      contactMix.value=contactTarget;
      if(!reading&&contactDetail){contactDetail.texture.dispose();contactDetail=null;contactMap.value=initialTexture;}
    }
    syncOverlays();renderer.render(scene,camera);idleVista();
    if(Math.abs(x-current.x)+Math.abs(y-current.y)>.0005||difference>=.5||lightDifference>=.001||contactDifference>=.002||inkDifference>=.002)requestRender();else lastTime=0;
  }
  function resize(){
    const box=stage.parentElement.getBoundingClientRect();
    const width=Math.round(box.width),height=Math.round(box.height);
    const zoomRatio=Math.min(basePixelRatio*2,3840/Math.max(1,width),2160/Math.max(1,height));
    const ratio=detailResolution?Math.max(basePixelRatio,zoomRatio):basePixelRatio;
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)||renderer.getPixelRatio()!==ratio){
      renderer.setDrawingBufferSize(width,height,ratio);
    }
    requestRender();
  }
  function refreshFocusDetail(){
    if(!detailLayers.length)return;
    const revision=++detailRevision;
    const label=reading==='wall-photos'?'WallPhoto':focused?'Sticker':null;
    const layer=detailLayers.find(candidate=>candidate.label===label);
    const key=currentLight;
    function commit(){
      if(revision!==detailRevision)return;
      for(const candidate of detailLayers)for(const [cached,texture] of candidate.maps)if(candidate!==layer||cached!==key){texture.dispose();candidate.maps.delete(cached);}
      for(const candidate of detailLayers)candidate.show(candidate===layer);
      stickerCloseup=layer===stickerLayer;
      detailResolution=layer?.maps.has(key)??false;
      resize();
    }
    // Keep the baked image until the relevant atlas is ready, then sharpen
    // the settled close-up. The view and input geometry stay in place.
    const pending=layer?.load(key);
    if(pending)void pending.then(commit);
    else commit();
  }
  function loadHomeStickers(key){
    if(!stickerLayer)return;
    // Let the baked still paint before requesting the small sticker atlas.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const pending=stickerLayer.load(key,true);
      if(pending)void pending.then(()=>{stickerLayer.show(stickerCloseup);requestRender();});
    }));
  }
  function finishShellFocus(){
    if(!shellSettleTimer)return;
    clearTimeout(shellSettleTimer);shellSettleTimer=0;
    refreshFocusDetail();
  }
  stage.addEventListener('transitionend',event=>{
    if(event.target===stage&&event.propertyName==='transform')finishShellFocus();
  });
  const observer=new ResizeObserver(resize);observer.observe(stage.parentElement);resize();
  window.addEventListener('pointermove',event=>{if(!motion||focused||reading||zooming||suspended)return;const box=stage.parentElement.getBoundingClientRect();pointer.set(Math.max(-1,Math.min(1,(event.clientX-box.left)/box.width*2-1)),Math.max(-1,Math.min(1,1-(event.clientY-box.top)/box.height*2)));requestRender();},{passive:true});
  window.addEventListener('blur',()=>{pointer.set(0,0);requestRender();});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;lastTime=0;if(visible)requestRender();else if(frame){cancelAnimationFrame(frame);frame=0;}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();canvas.classList.remove('is-ready');});
  canvas.addEventListener('webglcontextrestored',()=>{requestRender();canvas.classList.add('is-ready');});
  async function loadLighting(key,archive){
    const id=archive?key+'-archive':key;
    if(!textures.has(id)){
      if(!pendingTextures.has(id))pendingTextures.set(id,loader.loadAsync(roomImage(key,archive)).then(texture=>{
        prepare(texture);textures.set(id,texture);return texture;
      }).finally(()=>pendingTextures.delete(id)));
      await pendingTextures.get(id);
    }
    const paperMaps=await Promise.all(paperLabels.map(label=>loadPaper(label,key)));
    return {texture:textures.get(id),paperMaps};
  }
  async function setLighting(period,lamp,archive=roomVariant,immediate=false){
    const key=lightingKey(period,lamp),request=++lightingRequest;
    const {texture,paperMaps}=await loadLighting(key,archive);
    if(request!==lightingRequest)return false;
    const swapped=roomVariant!==archive;
    roomVariant=archive;
    const slot=LIGHTING_KEYS.indexOf(key),name=textureNames[slot];
    uniforms[name].value=texture;
    paperLabels.forEach((label,i)=>{
      const detail=paperTextures.get(`${label}:${key}:full`);
      paperUniforms[label][name].value=detail||paperMaps[i];
    });
    for(let i=0;i<5;i++)targetWeights[i]=i===slot?1:0;
    for(const other of textureNames)if(uniforms[other].value!==texture&&uniforms[other].value!==initialTexture)retiring.add(uniforms[other].value);
    retiring.delete(texture);
    if(immediate)uniforms.uWeights.value.splice(0,5,...targetWeights);
    if(swapped){
      for(const [id,old] of textures){
        if(id===initialLighting||id.endsWith('-archive')===archive)continue;
        for(const name of textureNames)if(uniforms[name].value===old)uniforms[name].value=initialTexture;
        old.dispose();textures.delete(id);
      }
    }
    if(key!==currentLight){
      currentLight=key;void syncContact();
      loadHomeStickers(key);
      if(!shellSettleTimer&&!zooming&&(focused||reading==='wall-photos'))refreshFocusDetail();
    }
    requestRender();return true;
  }
  renderer.compile(scene,camera);renderer.render(scene,camera);const loadMs=performance.now()-began;onReady();
  loadHomeStickers(initialLighting);
  return{
    getLightKey:()=>currentLight,
    preloadDownloadButtonHover:loadDownloadButtonTexture,
    setDownloadButtonHover,
    setMotion(value){motion=value;if(!value)pointer.set(0,0);requestRender();},
    setFocused(value){
      const changed=focused!==value;
      focused=value;pointer.set(0,0);
      if(changed&&detailLayers.length){
        detailRevision++;
        clearTimeout(shellSettleTimer);
        shellSettleTimer=setTimeout(finishShellFocus,motion?FOCUS_DURATION_MS+80:0);
      }
      requestRender();
    },
    setReading(name,progress=0){
      const changed=name!==reading;
      if(changed){
        detailRevision++;
        focusFlight={from:{...framing,photoFocus:wallPhotoFocus.value},elapsed:0};zooming=enabled;stage.dataset.zooming=String(zooming);
        void detailPaper(name).catch(error=>console.warn('Paper detail unavailable',error));
      }
      reading=name;
      if(changed)void syncContact();
      readingProgress=progress;pointer.set(0,0);
      requestRender();
    },
    getReadingMetrics(){return readingFrame(metadata,'resume',dimensions());},
    setSuspended(value){suspended=value;lastTime=0;if(value&&frame){cancelAnimationFrame(frame);frame=0;}else requestRender();},
    setEnabled(value){enabled=value;if(!value){if(frame){cancelAnimationFrame(frame);frame=0;}current.set(0,0);zooming=false;stage.dataset.zooming='false';Object.assign(framing,{scale:1,x:0,y:0});camera.position.copy(basePosition);camera.projectionMatrix.copy(baseProjection);camera.updateMatrixWorld();syncOverlays();}else{zooming=!!reading;stage.dataset.zooming=String(zooming);requestRender();}},
    setLighting(period,lamp){return setLighting(period,lamp).catch(error=>console.warn('Lighting render unavailable',error));},
    prepareRoomVariant(archive,period,lamp){return loadLighting(lightingKey(period,lamp),archive);},
    setRoomVariant(archive,period,lamp){return setLighting(period,lamp,archive,true);},
    getStats(){const resident=new Set([...textures.values(),...paperTextures.values(),...buttonTextures.values(),...detailLayers.flatMap(layer=>[...layer.maps.values(),...layer.homeMaps.values()]),...(contactDetail?[contactDetail.texture]:[])]);const textureBytes=[...resident].reduce((sum,t)=>sum+(t.image?.width||0)*(t.image?.height||0)*4*(t.generateMipmaps?4/3:1),0);return{meshes:meshCount,triangles:Math.round(triangles),drawCalls:renderer.info.render.calls,fps,loadMs,textures:renderer.info.memory.textures,textureBytesEstimate:Math.round(textureBytes),memoryProfile,geometry:renderer.info.memory.geometries,cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),zooming,realMaterialView:0,renderMethod:'blender-fixed',pixelRatio:renderer.getPixelRatio(),anisotropy:Math.min(16,renderer.capabilities.getMaxAnisotropy())};}
  };
}
