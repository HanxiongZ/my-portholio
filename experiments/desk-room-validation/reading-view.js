// Fixed-view optical reading: the same Blender materials and lighting at every scale.
export function readingFrame(layout,name,{width,height,viewWidth,viewHeight},progress=0){
  if(!name)return{scale:1,x:0,y:0,maxPan:0};
  const object=layout.focusTargets?.[name];
  const [left,top,w,h]=(object||layout.overlays[name]).rect;
  if(object?.group){
    const scale=Math.max(1,Math.min(4.5,viewWidth*.82/(w*width),viewHeight*.74/(h*height)));
    const offset=(center,stageSize,viewSize)=>{
      const extent=Math.max(0,(stageSize*scale-viewSize)/2);
      return Math.max(-extent,Math.min(extent,(.5-center)*stageSize*scale));
    };
    return{scale,x:offset(left+w/2,width,viewWidth),y:offset(top+h/2,height,viewHeight),maxPan:0};
  }
  if(object){
    const scale=Math.min(5.5,Math.min(460,viewWidth*.36)/(w*width),viewHeight*.56/(h*height));
    return{scale,x:-(left+w/2-.5)*width*scale-viewWidth*.15,y:-(top+h/2-.5)*height*scale,maxPan:0};
  }
  const scale=name==='resume'
    ?Math.min(850,viewWidth*.64)/(w*width)
    :Math.min(Math.min(900,viewWidth*.66)/(w*width),viewHeight*.58/(h*height));
  const pageHeight=h*height*scale;
  const maxPan=name==='resume'?Math.max(0,pageHeight-viewHeight*.82):0;
  const targetY=name==='resume'&&maxPan>0?viewHeight*.09+pageHeight/2-Math.max(0,Math.min(1,progress))*maxPan:viewHeight/2;
  return{scale,x:-(left+w/2-.5)*width*scale,y:targetY-viewHeight/2-(top+h/2-.5)*height*scale,maxPan};
}
