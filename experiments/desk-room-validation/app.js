import {PERIOD_LABELS,getLocalPeriod,lightingKey} from './lighting-presets.js';
import {currentRoomStill} from './final-media.js';
import {loadSceneLayout,applyStaticLayout} from './scene-layout.js';
import {createDeskClock,weatherIcon} from './desk-clock.js';
import {readingFrame} from './reading-view.js';
const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const projects=[
  {id:3,title:'Co-Act',category:'GUI Design',year:'2023',image:'coact.jpg',description:'A collaborative GUI that empowers service mechanics to navigate machine complexity in forestry.',content:'Envisioning the forestry service in 5 years, CO-ACT is a collaborative GUI that facilitates the exchange of tacit knowledge in a shared digital space. The system uses AI to augment human judgement rather than replace it, supporting safe, precise and efficient operations.',tags:'GUI · Tacit knowledge',team:'Anjuli Acharya, Dide Sevinçok, Lin Wang'},
  {id:5,title:'ColorOS',category:'UX Design · OPPO',year:'2023',image:'coloros.webp',description:'Shaping everyday multimedia experiences for ColorOS',content:'Originally designed during my time as an UX Designer at OPPO, this feature enables users to adjust the spatial placement of audio. In 2026, I revisited the experience through vibe coding, exploring a more intuitive interaction model—one that feels natural, reduces frustration, and brings a greater sense of clarity and control to the listening experience.',tags:'Spatial interaction · UX/UI · Vibe coding'},
  {id:2,title:'Beyond the Clicks',category:'Physical UX Internship',year:'2025',image:'volvo.jpg',description:'Designing haptics to extend the possibilities of physical controls at Volvo Cars',content:'This project came from my exploration and design work around haptics during my internship at Volvo Cars. Investigated how tactile feedback can extend interaction layers on physical controls.',tags:'Haptics · Physical UX · Prototyping'},
  {id:4,title:'Inside the Machine',category:'Design for Service',year:'2024',image:'inside.jpg',description:'Reframing the sick leave experience with Försäkringskassan to make government bureaucracy transparent, inclusive, and empathetic.',content:'Inside the Machine tackles the systemic distrust and frustration citizens face during sick leave applications in Sweden. Through in-depth user research and co-creation workshops, we designed a solution that demystifies the bureaucracy. By making hidden processes visible and giving citizens clear control over their data and rights, we aim to rebuild trust and reframe the relationship between citizens and the government.',tags:'Strategic design · Participatory design · UX/UI',team:'Ece Günesen, Xingyu Liu'},
  {id:1,title:'From Novelty to Normality',category:'Master Thesis Project',year:'2026',image:'thesis.jpg',description:'Exploring the long term interactions with AI in the rural healthcare system',content:'This project is working in progress.',tags:'Physical AI · Rural healthcare · Long-term interaction'},
];
const sideProjects=[
  {id:6,title:'Obfuscation',category:'Type Design',year:'2024',image:'obfuscation.jpg',description:'Experimental typography.',content:'A daily practice of creating new letterforms based on strict geometric constraints.',tags:'Type design'},
  {id:9,title:'Shape Perspectives',category:'Poster',year:'2022',image:null,description:'Texture studies.',content:'A photographic series documenting the decay of industrial materials in urban environments.',tags:'Poster'},
];
const state={mode:'3d',time:'auto',period:getLocalPeriod(),night:false,lamp:true,focused:false,reading:null,readingProgress:0,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,engine:null,layout:null,ready:false,error:null};
const panel=$('#panel');const stage=$('#stage');let lastTrigger=null;
let lastDaytime='noon';
const clock=createDeskClock($('#desk-clock'));
function setDebug(enabled){document.body.classList.toggle('debug-mode',enabled);}
setDebug(new URLSearchParams(location.search).get('debug')==='1');
const escapeHTML=str=>String(str).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
fetch('./assets/resume-links.json').then(r=>{if(!r.ok)throw new Error('Resume links unavailable');return r.json();}).then(links=>{
  for(const link of links){
    if(!/^(https:\/\/|mailto:)/.test(link.href))continue;
    const a=document.createElement('a');a.href=link.href;a.setAttribute('aria-label',link.label);a.title=link.label;
    if(link.href.startsWith('https:')){a.target='_blank';a.rel='noopener';}
    [a.style.left,a.style.top,a.style.width,a.style.height]=link.rect.map(v=>`${v*100}%`);
    $('#resume-links').append(a);
  }
}).catch(error=>console.warn(error));
function announce(text){$('#announcement').textContent=text;}
function openPanel(html,trigger){
  lastTrigger=trigger||document.activeElement;$('#panel-content').innerHTML=html;
  if(!panel.open)panel.showModal();panel.scrollTop=0;$('.close-panel').focus({preventScroll:true});state.engine?.setSuspended(true);
}
function closePanel(){panel.close();state.engine?.setSuspended(false);lastTrigger?.focus({preventScroll:true});}
function title(label,heading){return `<p class="eyebrow">${label}</p><h1 id="panel-title">${heading}</h1>`;}
function projectRows(items){return `<div class="project-list">${items.map((p,i)=>`<button class="project-row" data-project="${p.id}"><small>${String(i+1).padStart(2,'0')}</small><span><strong>${p.title}</strong><small>${p.category} · ${p.year}</small></span><span>↗</span></button>`).join('')}</div>`;}
function showProject(id){
  const p=[...projects,...sideProjects].find(p=>p.id===Number(id));if(!p)return;
  openPanel(`<button class="back-link" data-action="${p.id>5?'playground':'all-work'}">← ${p.id>5?'Playground':'Selected work'}</button>${title(p.category,p.title)}<p class="intro">${p.description}</p><div class="project-meta"><span>${p.year}</span><span>${p.tags}</span></div>${p.image?`<img class="project-image" src="./assets/${p.image}" alt="${escapeHTML(p.title)} — existing portfolio image">`:''}<p class="panel-copy">${p.content}</p>${p.team?`<p class="small-note">Team up with: ${p.team}</p>`:''}<p class="small-note" data-debug-only>验证版先复用现有作品集的项目简介与图片；完整案例页面将在确认交互方式后接入。</p>`);
}
function focusWork(){if(state.focused){backToRoom();return;}if(state.reading)backToRoom();state.focused=true;stage.classList.add('is-focused');$('#back').hidden=document.body.dataset.sceneVersion==='current';$('#instruction').textContent='选择屏幕里的项目 · Esc 返回房间';state.engine?.setFocused(true);announce('电脑已放大，可以选择作品');}
let readingTrigger=null,readingFeedbackTimer;
function paperFeedback(text){
  clearTimeout(readingFeedbackTimer);const feedback=$('#reading-feedback');feedback.textContent=text;feedback.hidden=false;
  announce(text);readingFeedbackTimer=setTimeout(()=>{feedback.hidden=true;},2200);
}
function syncReading(){
  if(!state.layout)return;
  state.engine?.setReading(state.reading,state.readingProgress);
  if(state.mode==='image'){
    applyStaticLayout(state.layout,{stage,screen:$('#screen'),clock:$('#desk-clock')});
    const f=readingFrame(state.layout,state.reading,{width:stage.clientWidth,height:stage.clientHeight,viewWidth:innerWidth,viewHeight:innerHeight},state.readingProgress);
    stage.style.transform=state.reading?`translate(${f.x}px,${f.y}px) scale(${f.scale})`:'';
  }else stage.style.transform='';
}
const objectDescriptions={
  experience:{meta:'WORK & EDUCATION',title:'Places that shaped my practice.',copy:'Interaction design at Umeå Institute of Design, with experience in physical UX at Volvo Cars and everyday digital experiences at OPPO.'},
};
function describeObject(name){
  const description=$('#object-description');
  if(!description)return;
  const key=state.layout?.objectTargets?.[name]?.action,content=objectDescriptions[key];
  description.hidden=true;
  if(!content){delete document.body.dataset.objectFocus;return;}
  description.querySelector('.object-description-meta').textContent=content.meta;
  description.querySelector('h2').textContent=content.title;
  description.querySelector('.object-description-copy').textContent=content.copy;
  document.body.dataset.objectFocus=name;
  if(state.mode==='image')description.hidden=false;
}
function focusSurface(name,trigger){
  if(!state.layout){announce('场景仍在加载，请稍后重试');return;}
  state.focused=false;stage.classList.remove('is-focused');$('#back').hidden=true;state.engine?.setFocused(false);
  readingTrigger=trigger;state.reading=name;state.readingProgress=0;document.body.dataset.reading=name;
  const optical=document.body.dataset.sceneVersion==='current'&&(
    state.layout.focusTargets?.[name]||(name==='contact'&&!state.engine?.hasFocusFilm?.(name))||document.body.hasAttribute('data-optical-navigation'));
  if(optical)document.body.dataset.opticalNavigation='true';
  $('#reading-controls').hidden=document.body.dataset.sceneVersion==='current'||!!optical;$('#reading-hint').hidden=name!=='resume';
  for(const el of stage.querySelectorAll('.hotspot,.screen,.console-screen'))el.inert=!optical;
  for(const surface of stage.querySelectorAll('[data-surface]')){
    const active=surface.dataset.surface===name;surface.inert=!active;
    surface.querySelector('.surface-content').inert=!active;surface.querySelector('.surface-cover').hidden=active;
  }
  describeObject(name);
  syncReading();
  if(optical)trigger?.focus({preventScroll:true});
  else if(document.body.dataset.sceneVersion==='current'){stage.tabIndex=-1;stage.focus({preventScroll:true});}
  else $('#reading-back').focus({preventScroll:true});
  announce(name==='wall-photos'?'镜头拉近三张拍立得，Esc 返回桌面':name==='resume'?'镜头拉近简历，滚动阅读，Esc 返回桌面':'镜头拉近名片，可以发送邮件、复制邮箱或访问 LinkedIn');
}
function backToRoom(){
  describeObject(null);
  const wasReading=state.reading;state.reading=null;state.readingProgress=0;delete document.body.dataset.reading;
  clearTimeout(readingFeedbackTimer);$('#reading-feedback').hidden=true;
  state.focused=false;stage.classList.remove('is-focused');$('#back').hidden=true;$('#reading-controls').hidden=true;
  for(const el of stage.querySelectorAll('.hotspot,.screen,.console-screen,[data-surface]'))el.inert=false;
  for(const surface of stage.querySelectorAll('[data-surface]')){surface.querySelector('.surface-content').inert=true;surface.querySelector('.surface-cover').hidden=false;}
  $('#instruction').textContent='移动鼠标探索 · 点击物品';state.engine?.setFocused(false);syncReading();
  if(wasReading&&(!state.engine||state.mode==='image')&&readingTrigger?.isConnected)readingTrigger.focus({preventScroll:true});
}
window.addEventListener('desk:readingend',event=>{
  if(event.detail.reading&&event.detail.reading===state.reading&&
     document.body.dataset.objectFocus===state.reading){
    $('#object-description').hidden=false;
  }
  if(!event.detail.reading&&!state.reading){
    delete document.body.dataset.opticalNavigation;
    if(readingTrigger?.isConnected)readingTrigger.focus({preventScroll:true});
  }
});
function scrollResume(pixels){
  if(state.reading!=='resume'||panel.open)return;
  const f=state.mode==='3d'&&state.engine?state.engine.getReadingMetrics():readingFrame(state.layout,'resume',{width:stage.clientWidth,height:stage.clientHeight,viewWidth:innerWidth,viewHeight:innerHeight});
  state.readingProgress=Math.max(0,Math.min(1,state.readingProgress+pixels/Math.max(1,f.maxPan)));syncReading();
}
window.addEventListener('wheel',event=>{
  if(state.reading!=='resume'||panel.open||event.ctrlKey)return;
  event.preventDefault();scrollResume(event.deltaY*(event.deltaMode===1?24:event.deltaMode===2?innerHeight:event.deltaMode===0?1:1));
},{passive:false});
function updateTime(periodOverride){
  const currentDesk=document.body.dataset.sceneVersion==='current';
  state.period=periodOverride||(state.time==='auto'?getLocalPeriod():state.time);state.night=state.period==='night';
  if(currentDesk){
    state.lamp=state.night;
    if(!state.night)lastDaytime=state.period;
  }
  $$('.segmented button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.time===state.time)));
  document.body.classList.toggle('night-ui',state.night);
  document.body.dataset.period=state.period;
  $$('.scene-images [data-lighting]').forEach(img=>img.dataset.active=String(img.dataset.lighting===lightingKey(state.period,state.lamp)||(state.night&&img.dataset.lighting==='night-on')));
  const lighting=state.engine?.setLighting(state.period,state.lamp);
  if(currentDesk&&(!state.ready||state.mode==='image')){
    const key=lightingKey(state.period,state.lamp);
    const image=$('#noon-image');
    image.dataset.lighting=key;
    image.dataset.active='true';
    const src=currentRoomStill(key,stage.dataset.disk==='archive');
    if(image.getAttribute('src')!==src)image.src=src;
  }
  $('.lamp-hotspot').setAttribute('aria-pressed',String(state.night&&state.lamp));
  $('.lamp-hotspot').setAttribute('aria-label',currentDesk
    ?(state.night?'台灯：切换到亮色':'台灯：切换到暗色')
    :state.night?`台灯：${state.lamp?'关闭':'打开'}灯光`:'台灯：切换夜景，试用灯光');
  const lampCaption=currentDesk?(state.night?'Light mode':'Dark mode'):(state.night?'Light':'Night light');
  $('.lamp-hotspot .hotspot-caption').innerHTML=`${lampCaption} <b>↗</b>`;
  return lighting;
}
function toggleLamp(){
  if(stage.dataset.diskSwapping==='true')return;
  if(document.body.dataset.sceneVersion==='current'){
    state.time=state.night?lastDaytime:'night';
    updateTime();
    announce(state.night?'已切换到夜晚，台灯亮起':'已切换到白天');
    return;
  }
  if(!state.night){state.time='night';state.lamp=true;}else state.lamp=!state.lamp;
  updateTime();
  announce(state.lamp?'台灯已打开':'台灯已关闭');
}
function showInfo(){
  const stats=state.engine?.getStats();
  const lightingDescription=document.body.dataset.sceneVersion==='current'
    ?'点击台灯在日景和开灯夜景之间平滑切换。'
    :'空间采用早晨、正午、傍晚和夜晚四档光线，切换时平滑过渡；夜晚可单独开关台灯。';
  openPanel(`${title('DESKTOP STUDY · 01','同一个房间，网页里试一试。')}<p class="intro">这一版验证视觉保真、点击入口、过渡和桌面端流畅度。</p><table class="info-table"><tr><th>当前呈现</th><td>${state.mode==='3d'&&state.ready?'同一套 Blender 光影 + 平滑放大':'Blender 静态渲染 + 网页交互'}</td></tr><tr><th>模型</th><td>${stats?`${stats.meshes} 个分组 · ${stats.triangles.toLocaleString()} 三角面`:'正在加载'}</td></tr><tr><th>模型文件</th><td>${state.layout?.modelBytes?(state.layout.modelBytes/1e6).toFixed(2):'—'} MB · GLB</td></tr><tr><th>绘制 / 帧</th><td>${stats?`${stats.drawCalls} 次`:'—'}</td></tr><tr><th>最近活动帧率</th><td>${stats?.fps?`${stats.fps.toFixed(0)} FPS（当前设备实测）`:'等待一次视差移动后采样'}</td></tr><tr><th>3D 准备耗时</th><td>${stats?`${(stats.loadMs/1000).toFixed(2)} 秒（当前连接）`:'—'}</td></tr><tr><th>当前光线</th><td>${PERIOD_LABELS[state.period]}${state.time==='auto'?' · 跟随当地时间':''}</td></tr></table><p class="validation-note">${lightingDescription}随时间模式按浏览器当地时段选择：06:00–11:00 早晨，11:00–16:00 正午，16:00–19:00 傍晚，其余时间为夜晚。这是四档氛围预设，不按天文日出日落计算。</p><p class="small-note">首页与阅读共用同一套 Blender 材质和光照；通过纸张的物理摆放角度和光学放大提高可读性。文字使用高分辨率印刷图、多级过滤和各向异性采样。可切换底部“3D 空间 / 渲染画面”比较。${state.error?' 当前设备已使用渲染画面回退。':''}</p>`);
}
function action(name,trigger){
  if(name==='object-focus'){
    if(state.reading===trigger.dataset.focusTarget){backToRoom();return;}
    focusSurface(trigger.dataset.focusTarget,trigger);
    if(trigger.dataset.focusTarget!=='wall-photos')announce('已放大，可查看旁边的经历描述，Esc 返回桌面');
    return;
  }
  if(name==='work'){focusWork();return;}
  if(name==='lamp'){toggleLamp();return;}
  if(name==='disk'){void state.engine?.swapDisk?.();return;}
  if(name==='info'){showInfo();return;}
  if(name==='clock'){
    const snapshot=clock.getSnapshot(),weather=snapshot.weather;
    const update=weather?new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'}).format(weather.fetchedAt):'—';
    openPanel(`${title('TIME & WEATHER','A small moment in Umeå.')}<p class="clock-panel-time">${escapeHTML(snapshot.time)}</p><p class="intro">${escapeHTML(snapshot.date)} · ${escapeHTML(snapshot.city)}</p><div class="clock-panel-weather">${weatherIcon(weather?.kind||'unknown')}<span>${weather?`${Math.round(weather.temperature)}°C · ${escapeHTML(weather.label)}`:'Weather temporarily unavailable'}</span></div><p class="small-note">时间跟随访问者的本地时钟。天气地点为 Umeå${snapshot.status==='stale'?'，当前显示最近一次缓存':''}；更新于 ${update}。</p><a class="text-link" href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo <span>↗</span></a>`,trigger);return;
  }
  if(name==='all-work'){openPanel(`${title('SELECTED WORK','Human, technology & life.')}<p class="intro">Selected interaction design projects.</p>${projectRows(projects)}`,trigger);return;}
  if(name==='resume'){
    focusSurface('resume',trigger);return;
  }
  if(name==='experience'){
    openPanel(`${title('EXPERIENCE','Places that shaped my practice.')}<div class="timeline"><h2>Work</h2><div class="timeline-row"><small>2025</small><div><strong>Volvo Cars</strong><p>Physical UX Design Intern · Göteborg<br>Haptics & Physical Interaction</p></div></div><div class="timeline-row"><small>2023</small><div><strong>OPPO</strong><p>UX Designer · Shenzhen<br>ColorOS Multimedia & Productivity</p></div></div><h2>Education</h2><div class="timeline-row"><small>2023 – Now</small><div><strong>Umeå Institute of Design</strong><p>MFA Interaction Design · Umeå</p></div></div><div class="timeline-row"><small>2016 – 2020</small><div><strong>South China Univ. of Tech</strong><p>BE Industrial Design · Guangzhou</p></div></div></div><p class="small-note" data-debug-only>信息来自现有作品集。拍立得的工作场所照片仍等待你挑选，因此保留空白。</p>`,trigger);return;
  }
  if(name==='contact'){
    focusSurface('contact',trigger);return;
  }
  if(name==='notes'){
    openPanel(`${title('NOTES','Human, technology and life.')}<p class="intro">Hi, I'm an interaction designer who tells stories about human, technology and life :)</p><div class="timeline"><h2>From the portfolio</h2><div class="timeline-row"><small>01</small><div><strong>Physical interaction</strong><p>Beyond the Clicks · Haptics at Volvo Cars</p></div></div><div class="timeline-row"><small>02</small><div><strong>Shared knowledge</strong><p>Co-Act · Collaborative GUI for forestry service</p></div></div><div class="timeline-row"><small>03</small><div><strong>Everyday experiences</strong><p>ColorOS · Multimedia and spatial interaction</p></div></div></div><p class="small-note" data-debug-only>笔记本入口的交互验证，暂时使用现有介绍与项目主题；没有新增虚构的个人笔记。</p>`,trigger);return;
  }
  if(name==='playground')openPanel(`${title('PLAYGROUND','Small explorations.')}<p class="intro">Experiments in type, image and material.</p>${projectRows(sideProjects)}<p class="small-note" data-debug-only>Arduino 在房间里代表 Playground 类别。这里先沿用现有小项目，不把收纳的板子虚构成一个已完成的项目。</p>`,trigger);
}
$('#screen-projects').innerHTML=projects.map((p,i)=>`<button data-project="${p.id}" aria-label="查看 ${p.title}"><small>${String(i+1).padStart(2,'0')}</small><span>${p.title}</span><b>↗</b></button>`).join('');
document.addEventListener('click',event=>{
  if(document.body.dataset.sceneVersion!=='current'||panel.open)return;
  const interfaceElement=event.target.closest('.portfolio-window,.screen-welcome,a,.surface-content button');
  if(interfaceElement)return;
  const target=event.target.closest('[data-action]');
  const currentObject=state.reading;
  if(currentObject){
    if(event.target.closest('#object-description'))return;
    const sameObject=target&&(
      (target.dataset.action==='object-focus'&&target.dataset.focusTarget===currentObject)||
      target.dataset.action===currentObject);
    const caseBehindObject=target?.dataset.action==='work';
    if(sameObject||caseBehindObject||(!target&&event.target.closest('.viewport'))){
      event.preventDefault();event.stopImmediatePropagation();backToRoom();
    }
    return;
  }
  if(state.focused&&event.target.closest('.viewport')){
    if(target&&target.dataset.action!=='work')return;
    event.preventDefault();event.stopImmediatePropagation();backToRoom();
  }
},{capture:true});
document.addEventListener('click',async event=>{
  const project=event.target.closest('[data-project]');if(project){if(!panel.open&&!state.focused)focusWork();showProject(project.dataset.project);return;}
  const trigger=event.target.closest('[data-action]');if(trigger){action(trigger.dataset.action,trigger);return;}
  const time=event.target.closest('[data-time]');if(time){if(stage.dataset.diskSwapping==='true')return;state.time=time.dataset.time;updateTime();return;}
  if(event.target.closest('#copy-card-email')){
    try{await navigator.clipboard.writeText('hanxiongzhang@hotmail.com');paperFeedback('邮箱已复制 ✓');}
    catch{paperFeedback('复制未成功，可以直接点击邮箱发送邮件');}
  }
});
$('.close-panel').addEventListener('click',closePanel);
panel.addEventListener('click',event=>{if(event.target===panel){const r=panel.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closePanel();}});
panel.addEventListener('close',()=>{state.engine?.setSuspended(false);});
$('#back').addEventListener('click',backToRoom);
$('#reading-back').addEventListener('click',backToRoom);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!panel.open)backToRoom();
  if(state.reading==='resume'&&!panel.open&&!['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)){
    const distance={ArrowDown:70,ArrowUp:-70,PageDown:innerHeight*.7,PageUp:-innerHeight*.7,' ':innerHeight*.7}[event.key];
    if(distance!==undefined&&!(event.key===' '&&event.target.closest('button,a'))){event.preventDefault();scrollResume(event.shiftKey&&event.key===' '?-distance:distance);}
    if(event.key==='Home'||event.key==='End'){event.preventDefault();state.readingProgress=event.key==='Home'?0:1;syncReading();}
  }
  if(event.shiftKey&&event.key.toLowerCase()==='d'&&!event.target.isContentEditable&&!['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)){event.preventDefault();setDebug(!document.body.classList.contains('debug-mode'));}
});
document.addEventListener('focusin',event=>{
  if(state.reading!=='resume'||!event.target.closest('.resume-links a'))return;
  const r=event.target.getBoundingClientRect();
  if(r.top<80||r.bottom>innerHeight-80)scrollResume(r.top-innerHeight*.45);
});
$('#mode').addEventListener('click',()=>{
  state.mode=state.mode==='3d'?'image':'3d';state.engine?.setEnabled(state.mode==='3d');
  $('#mode').textContent=state.mode==='3d'?'3D 空间':'渲染画面';$('#mode').setAttribute('aria-pressed',String(state.mode==='3d'));
  $('#room-canvas').classList.toggle('is-ready',state.mode==='3d'&&state.ready);
  syncReading();
});
$('#motion').addEventListener('click',()=>{state.motion=!state.motion;state.engine?.setMotion(state.motion);updateMotion();});
function updateMotion(){$('#motion').textContent=`视差 · ${state.motion?'开':'关'}`;$('#motion').setAttribute('aria-pressed',String(state.motion));}
function syncLocalTime(){
  if(state.time==='auto'&&stage.dataset.diskSwapping!=='true'&&getLocalPeriod()!==state.period)updateTime();
}
setInterval(syncLocalTime,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLocalTime();});
updateTime();updateMotion();
window.__deskStudy={getState:()=>({mode:state.mode,time:state.time,period:state.period,night:state.night,lamp:state.lamp,focused:state.focused,reading:state.reading,readingProgress:state.readingProgress,ready:state.ready,error:state.error,clock:clock.getSnapshot(),stats:state.engine?.getStats()})};
new ResizeObserver(()=>{if(state.layout){if(!state.ready||state.mode==='image')applyStaticLayout(state.layout,{stage,screen:$('#screen'),clock:$('#desk-clock')});syncReading();}}).observe($('#scene-fit'));
async function init3D(){
  try{
    state.layout=await loadSceneLayout();applyStaticLayout(state.layout,{stage,screen:$('#screen'),clock:$('#desk-clock')});
    const {createRoom}=await import('./room-engine.js');
    state.engine=await createRoom({canvas:$('#room-canvas'),stage,screen:$('#screen'),clock:$('#desk-clock'),layout:state.layout,initialLighting:lightingKey(state.period,state.lamp),onReady(){state.ready=true;$('#room-canvas').classList.toggle('is-ready',state.mode==='3d');$('#loading').classList.add('is-done');$('#render-status').textContent='桌面验证版 · 就绪';}});
    state.engine.setMotion(state.motion);state.engine.setLighting(state.period,state.lamp);state.engine.setEnabled(state.mode==='3d');state.engine.setSuspended(panel.open);
    syncReading();
    window.dispatchEvent(new Event('desk:ready'));
    (self.requestIdleCallback||setTimeout)(()=>fetch('/portfolio/index.html').then(r=>r.ok?r.text():'').then(html=>{
      for(const [,href] of html.matchAll(/(?:src|href)="(\/portfolio\/assets\/[^"]+\.(?:js|css))"/g)){const link=document.createElement('link');link.rel='prefetch';link.href=href;document.head.append(link);}
    }).catch(()=>{}),{timeout:4000});
  }catch(error){
    console.error('Desk 3D unavailable; image interactions remain available.',error);state.error=String(error);state.mode='image';$('#mode').textContent='渲染画面';$('#mode').setAttribute('aria-pressed','false');$('#mode').disabled=true;$('#render-status').textContent='渲染画面 · 就绪';$('#loading').classList.add('is-done');
    syncReading();
  }
}
init3D();
