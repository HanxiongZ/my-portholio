let metadataPromise;
export function loadSceneLayout(){
  if(!metadataPromise)metadataPromise=fetch('./assets/scene.json').then(response=>{
    if(!response.ok)throw new Error('Room layout unavailable');
    return response.json();
  }).catch(error=>{metadataPromise=null;throw error;});
  return metadataPromise;
}

// A perspective transform keeps the live watch face attached to its tilted glass.
export function quadMatrix(points,width=240,height=220){
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
  const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3;
  const dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
  const determinant=dx1*dy2-dx2*dy1;
  let g=0,h=0;
  if(Math.abs(dx3)+Math.abs(dy3)>1e-8&&Math.abs(determinant)>1e-8){g=(dx3*dy2-dx2*dy3)/determinant;h=(dx1*dy3-dx3*dy1)/determinant;}
  const a=x1-x0+g*x1,b=x3-x0+h*x3,d=y1-y0+g*y1,e=y3-y0+h*y3;
  return [a/width,d/width,0,g/width,b/height,e/height,0,h/height,0,0,1,0,x0,y0,0,1];
}
export function placeDisplay(element,quad,stageWidth,stageHeight,perspective=false){
  if(!element||!quad)return;
  if(perspective){
    const points=quad.map(([x,y])=>[x*stageWidth,y*stageHeight]);
    element.style.transform=`matrix3d(${quadMatrix(points,Number(element.dataset.surfaceWidth)||240,Number(element.dataset.surfaceHeight)||220).join(',')})`;
    element.style.visibility='visible';
  }else{
    const xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1]);
    element.style.left=`${Math.min(...xs)*100}%`;element.style.top=`${Math.min(...ys)*100}%`;
    element.style.width=`${(Math.max(...xs)-Math.min(...xs))*100}%`;element.style.height=`${(Math.max(...ys)-Math.min(...ys))*100}%`;
  }
}
export function applyStaticLayout(metadata,{stage,screen,clock}){
  const width=stage.clientWidth,height=stage.clientHeight;
  placeDisplay(screen,metadata.overlays?.screen?.quad,width,height);
  placeDisplay(clock,metadata.overlays?.clock?.quad,width,height,true);
  for(const name of ['contact','resume'])placeDisplay(stage.querySelector(`[data-surface="${name}"]`),metadata.overlays?.[name]?.quad,width,height,true);
  for(const [key,rect] of Object.entries(metadata.hitRectangles||{})){
    const button=stage.querySelector(`.hotspot[data-action="${key}"]`);if(!button)continue;
    [button.style.left,button.style.top,button.style.width,button.style.height]=rect.map(v=>`${v*100}%`);
  }
}
