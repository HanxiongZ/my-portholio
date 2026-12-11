const CITY={name:'Umeå',latitude:63.82842,longitude:20.25972};
const CACHE_KEY='desk-room-umea-weather-v1',FRESH_MS=30*60*1000,MAX_STALE_MS=2*60*60*1000;
export function describeWeather(code,isDay=true){
  if(code===0)return{kind:isDay?'clear':'clear-night',label:'Clear'};
  if(code===1||code===2)return{kind:'partly-cloudy',label:'Partly cloudy'};
  if(code===3)return{kind:'cloudy',label:'Cloudy'};
  if(code===45||code===48)return{kind:'fog',label:'Fog'};
  if([51,53,55,56,57].includes(code))return{kind:'rain',label:'Drizzle'};
  if([61,63,65,66,67,80,81,82].includes(code))return{kind:'rain',label:'Rain'};
  if([71,73,75,77,85,86].includes(code))return{kind:'snow',label:'Snow'};
  if([95,96,97,99].includes(code))return{kind:'thunder',label:'Thunderstorm'};
  return{kind:'unknown',label:'Weather'};
}
export function validateWeather(payload){
  const current=payload?.current;
  if(!Number.isFinite(current?.temperature_2m)||current.temperature_2m< -100||current.temperature_2m>70||!Number.isInteger(current.weather_code)||current.weather_code<0||current.weather_code>99||![0,1].includes(current.is_day))throw new Error('Weather data unavailable');
  return{temperature:current.temperature_2m,code:current.weather_code,isDay:current.is_day===1,validTime:current.time,fetchedAt:Date.now()};
}
export function weatherIcon(kind){
  const cloud='<path d="M6 18h13a4 4 0 0 0 0-8 6 6 0 0 0-11.6-1A4.5 4.5 0 0 0 6 18Z"/>';
  let drawing=cloud;
  if(kind==='clear')drawing='<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
  if(kind==='clear-night')drawing='<path d="M19 16A8 8 0 0 1 8 5a8 8 0 1 0 11 11Z"/>';
  if(kind==='partly-cloudy')drawing='<path d="M6 4v2M2 8h2m1-5 1 1m6 0 1-1"/><path d="M5 12a4 4 0 1 1 7-4"/>'+cloud;
  if(kind==='rain')drawing=cloud+'<path d="m8 21-1 2m6-2-1 2m6-2-1 2"/>';
  if(kind==='snow')drawing=cloud+'<path d="M7 21h.1m5 1h.1m5-1h.1"/>';
  if(kind==='fog')drawing=cloud+'<path d="M4 21h16M7 24h10"/>';
  if(kind==='thunder')drawing=cloud+'<path d="m13 17-3 5h4l-2 4"/>';
  if(kind==='unknown')drawing='<path d="M7 9a5 5 0 0 1 10 0c0 3-5 3-5 6m0 5h.1"/>';
  return `<svg viewBox="0 0 26 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
}
export function createDeskClock(element){
  let timer,weatherTimer,inFlight=false,weather=null,status='loading',lastMinute='';
  const timeFormat=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short'});
  const text=(selector,value)=>{const node=element.querySelector(selector);if(node)node.textContent=value;};
  function updateLabel(){const description=weather?describeWeather(weather.code,weather.isDay):null;element.setAttribute('aria-label',`${timeFormat.format(new Date())}, ${CITY.name}, ${weather?`${Math.round(weather.temperature)} degrees, ${description.label}`:'weather unavailable'}`);}
  function tick(){
    clearTimeout(timer);const now=new Date(),time=timeFormat.format(now);
    if(time!==lastMinute){text('[data-clock-time]',time);text('[data-clock-date]',dateFormat.format(now).toUpperCase());lastMinute=time;updateLabel();}
    if(!document.hidden)timer=setTimeout(tick,60000-(Date.now()%60000)+30);
  }
  function renderWeather(){
    const description=weather?describeWeather(weather.code,weather.isDay):{kind:'unknown',label:status==='loading'?'Loading':'Unavailable'};
    text('[data-clock-temperature]',weather?`${Math.round(weather.temperature)}°`:'—°');
    text('[data-clock-weather-label]',description.label);
    element.querySelector('[data-clock-icon]').innerHTML=weatherIcon(description.kind);
    element.dataset.weather=description.kind;element.dataset.weatherStatus=status;
    updateLabel();
    element.title=`${CITY.name} · ${description.label}${status==='stale'?' · cached weather':''}`;
    document.body.dataset.weather=description.kind;
    window.dispatchEvent(new CustomEvent('desk:weather',{detail:{...getSnapshot(),kind:description.kind}}));
  }
  function readCache(){
    try{const data=JSON.parse(localStorage.getItem(CACHE_KEY));if(data&&Number.isFinite(data.temperature)&&data.temperature>=-100&&data.temperature<=70&&Number.isInteger(data.code)&&data.code>=0&&data.code<=99&&typeof data.isDay==='boolean'&&Number.isFinite(data.fetchedAt)&&Date.now()-data.fetchedAt>=0&&Date.now()-data.fetchedAt<MAX_STALE_MS)weather=data;}catch{}
  }
  async function refresh(){
    clearTimeout(weatherTimer);
    if(inFlight||document.hidden)return;
    if(weather&&Date.now()-weather.fetchedAt<FRESH_MS){status='ready';renderWeather();weatherTimer=setTimeout(refresh,FRESH_MS-(Date.now()-weather.fetchedAt));return;}
    inFlight=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const url=new URL('https://api.open-meteo.com/v1/forecast');
      url.search=new URLSearchParams({latitude:String(CITY.latitude),longitude:String(CITY.longitude),current:'temperature_2m,weather_code,is_day',timezone:'Europe/Stockholm',timeformat:'unixtime',forecast_days:'1'}).toString();
      const response=await fetch(url,{signal:controller.signal});if(!response.ok)throw new Error('Weather request unavailable');
      weather=validateWeather(await response.json());status='ready';try{localStorage.setItem(CACHE_KEY,JSON.stringify(weather));}catch{}
    }catch{
      if(weather&&Date.now()-weather.fetchedAt<MAX_STALE_MS)status='stale';else{weather=null;status='unavailable';}
    }finally{
      clearTimeout(timeout);inFlight=false;renderWeather();if(!document.hidden)weatherTimer=setTimeout(refresh,status==='ready'?FRESH_MS:5*60*1000);
    }
  }
  function getSnapshot(){return{city:CITY.name,time:timeFormat.format(new Date()),date:dateFormat.format(new Date()),weather:weather?{...weather,...describeWeather(weather.code,weather.isDay)}:null,status};}
  document.addEventListener('visibilitychange',()=>{clearTimeout(timer);clearTimeout(weatherTimer);if(!document.hidden){lastMinute='';tick();refresh();}});
  readCache();status=weather?'stale':'loading';tick();renderWeather();refresh();
  return{getSnapshot,refresh};
}
