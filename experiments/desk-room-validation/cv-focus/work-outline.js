import {Vector3} from 'three';
import {frameStageSize} from '../room-engine.js';

function projectOffset(stage, anchor, property, hotspot) {
  const projected = new Vector3();
  let rest, originalProjection, previous, targets;
  const name = property.slice(2, -'-outline-offset'.length);
  // Elements that use the offset: the outline SVG, anything whose inline style references it, the hotspot.
  const users = () => [...new Set([
    ...stage.querySelectorAll(`.${name}-outline,[style*="${property}"]`),
    ...(name === 'work' ? stage.querySelectorAll('.work-hotspot') : []),
    ...(name === 'printer' ? stage.querySelectorAll('.resume-hotspot') : []),
    ...(hotspot ? [hotspot] : []),
  ])];
  return camera => {
    const [width, height] = frameStageSize(stage);
    projected.copy(anchor).project(camera);
    rest ??= projected.clone();
    originalProjection ??= camera.projectionMatrix.elements[0];
    const scale = camera.projectionMatrix.elements[0] / originalProjection;
    const left = (rest.x + 1) * width / 2;
    const top = (1 - rest.y) * height / 2;
    const x = (projected.x + 1) * width / 2 - left * scale;
    const y = (1 - projected.y) * height / 2 - top * scale;
    const next = `matrix(${scale},0,0,${scale},${x},${y})`;
    if (next !== previous) {
      if (!targets || targets.some(element => !element.isConnected)) targets = users();
      for (const element of targets) element.style.setProperty(property, next);
      if (hotspot) {
        const hitX = parseFloat(hotspot.style.left) / 100 * width;
        const hitY = parseFloat(hotspot.style.top) / 100 * height;
        hotspot.style.transformOrigin = '0 0';
        hotspot.style.transform = `translate(${x+(scale-1)*hitX}px,${y+(scale-1)*hitY}px) scale(${scale})`;
      }
      previous = next;
    }
  };
}

// Centre the soft highlight on the visible bevel and its dark edge.
// The lower edge disappears behind the keyboard.
export function mountWorkOutline(stage) {
  const hotspot = stage.querySelector('.work-hotspot');
  hotspot.insertAdjacentHTML('afterend', `
    <svg class="work-outline" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>
        <path id="work-case-edge" vector-effect="non-scaling-stroke"
          d="M 694 989 V 306 Q 694 294 706 294 H 1215 Q 1225.5 294 1225.5 307 V 989"/>
        <linearGradient id="work-case-light" gradientUnits="userSpaceOnUse"
          x1="0" y1="294" x2="0" y2="989">
          <stop offset="0" stop-color="#faf5e8" stop-opacity=".50"/>
          <stop offset=".45" stop-color="#faf5e8" stop-opacity=".34"/>
          <stop offset=".88" stop-color="#faf5e8" stop-opacity=".20"/>
          <stop offset="1" stop-color="#faf5e8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <use class="work-outline-focus" href="#work-case-edge"/>
      <use class="work-outline-light" href="#work-case-edge"/>
    </svg>
  `);

  // The camera only translates in its image plane at home. Projecting one
  // point at the case depth keeps the hit area and outline on the same plane.
  return projectOffset(stage, new Vector3(-.77, 1.1275, -1.053), '--work-outline-offset', hotspot);
}

export function mountPrinterOutline(stage, layout) {
  const hotspot = stage.querySelector('.resume-hotspot');
  const [left, top, right, bottom] = [1254, 195, 1920, 843];
  const hit = [[1254,635],[1284,624],[1388,626],[1381,198],[1669,195],
    [1681,627],[1776,630],[1840,655],[1920,687],[1920,843],[1332,843],[1254,766]];
  const rect = [left / 1920, top / 1080, (right - left) / 1920, (bottom - top) / 1080];
  layout.hitRectangles.resume = rect;
  [hotspot.style.left, hotspot.style.top, hotspot.style.width, hotspot.style.height] = rect.map(value => `${value * 100}%`);
  hotspot.style.clipPath = `polygon(${hit.map(([x,y]) => `${(x-left)/(right-left)*100}% ${(y-top)/(bottom-top)*100}%`).join(',')})`;
  hotspot.setAttribute('aria-label', '打印机和简历纸：拉近阅读简历');

  // The page emerges from the printer, and the contact card occludes its base.
  hotspot.insertAdjacentHTML('afterend', `
    <svg class="printer-outline" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>
        <path id="printer-visible-edge" vector-effect="non-scaling-stroke" d="
          M 1389 627 Q 1391 428 1382 202 Q 1382 198 1387 198
          L 1666 197 Q 1670 198 1670 204 Q 1681 435 1679 629
          M 1389 627 L 1330 625 L 1286 627 Q 1258 629 1257 641
          L 1257 763 Q 1257 770 1262 775 L 1332 836 Q 1337 840 1346 840 H 1537
          M 1679 629 Q 1735 628 1779 634 L 1835 653 Q 1858 662 1868 679 L 1930 686
          M 1717 840 H 1930"/>
      </defs>
      <use class="work-outline-focus" href="#printer-visible-edge"/>
      <use class="printer-outline-light" href="#printer-visible-edge"/>
    </svg>
  `);
  return projectOffset(stage, new Vector3(-.30, 1.06, -1.55), '--printer-outline-offset', hotspot);
}

export function mountDeskOutlines(stage, layout) {
  const entries = [
    {name:'lamp', anchor:[-1.17,1,-1.52], rect:[226,425,421,870],
      edge:'M 262 433 Q 288 422 302 444 L 407 526 Q 427 550 397 571 Q 380 588 357 579 L 324 533 V 777 L 386 773 Q 406 774 409 792 L 412 833 L 310 838 L 230 865 L 230 824 Q 231 807 251 799 L 286 790 V 502 Q 254 476 262 433 Z'},
    {name:'contact', anchor:[-.403,.8125,-1.225], rect:[1527,835,1740,964],
      edge:'M 1537 840 L 1709 839 Q 1717 840 1718 850 L 1723 912 L 1730 937 L 1729 956 L 1542 949 Q 1531 948 1530 935 Z'},
    {name:'disk', anchor:[-1.032,.85,-1.22], rect:[397,747,563,949],
      edge:'M 408 753 L 546 753 L 553 763 L 549 893 L 403 891 Z',
      alternate:'M 408 794 L 542 794 Q 552 794 551 805 L 551 937 L 400 941 Z'}
  ];
  const sync = entries.map(({name,anchor,rect,edge,alternate}) => {
    const hotspot=stage.querySelector(name==='disk'?'.floppy-hotspot':`.${name}-hotspot`);
    const [left,top,right,bottom]=rect;
    const normalized=[left/1920,top/1080,(right-left)/1920,(bottom-top)/1080];
    layout.hitRectangles[name]=normalized;
    [hotspot.style.left,hotspot.style.top,hotspot.style.width,hotspot.style.height]=normalized.map(value=>value*100+'%');
    hotspot.style.setProperty('--object-offset',`var(--${name}-outline-offset, none)`);
    const shape=(path,className='')=>`<path class="work-outline-focus ${className}" vector-effect="non-scaling-stroke" d="${path}"/><path class="printer-outline-light ${className}" vector-effect="non-scaling-stroke" d="${path}"/>`;
    hotspot.insertAdjacentHTML('afterend',`
      <svg class="desk-object-outline ${name}-outline" viewBox="0 0 1920 1080" aria-hidden="true" style="--object-offset:var(--${name}-outline-offset, none)">
        ${shape(edge,alternate?'disk-selected-state':'')}
        ${alternate?shape(alternate,'disk-archive-state'):''}
      </svg>`);
    return projectOffset(stage,new Vector3(...anchor),`--${name}-outline-offset`, hotspot);
  });
  for(const [key,target]of Object.entries(layout.objectTargets||{})){
    if(target.action!=='experience')continue;
    const points=target.hull, xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top;
    layout.focusTargets??={};
    const focusTarget=target.focusTarget||key;
    layout.focusTargets[focusTarget]=(target.focusTarget&&layout.wallPhotos?.focus)||{rect:[left,top,width,height]};
    const button=document.createElement('button');
    button.className='hotspot experience-object-hotspot';
    button.dataset.action='object-focus';button.dataset.focusTarget=focusTarget;
    button.setAttribute('aria-label',target.focusTarget?'拍立得照片，拉近查看三张':'拍立得：放大查看经历');
    [button.style.left,button.style.top,button.style.width,button.style.height]=[left,top,width,height].map(v=>v*100+'%');
    button.style.clipPath='polygon('+points.map(([x,y])=>((x-left)/width*100)+'% '+((y-top)/height*100)+'%').join(',')+')';
    button.style.setProperty('--object-offset','var(--'+key+'-outline-offset, none)');
    stage.append(button);
    const path='M '+points.map(([x,y])=>x*1920+' '+y*1080).join(' L ')+' Z';
    button.insertAdjacentHTML('afterend',`<svg class="desk-object-outline" viewBox="0 0 1920 1080" aria-hidden="true" style="--object-offset:var(--${key}-outline-offset, none)"><path class="work-outline-focus" vector-effect="non-scaling-stroke" d="${path}"/><path class="printer-outline-light" vector-effect="non-scaling-stroke" d="${path}"/></svg>`);
    const [x,y,z]=target.anchor;
    sync.push(projectOffset(stage,new Vector3(x,z,-y),'--'+key+'-outline-offset',button));
  }
  return camera=>sync.forEach(project=>project(camera));
}
