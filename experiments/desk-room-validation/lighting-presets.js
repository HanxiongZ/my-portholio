export const PERIOD_LABELS={morning:'早晨',noon:'正午',evening:'傍晚',night:'夜晚'};
export const LIGHTING_KEYS=['morning','noon','evening','night-on','night-off'];
export const LIGHTING_ASSETS=Object.fromEntries(LIGHTING_KEYS.map(key=>[key,`./assets/${key}.jpg`]));
export function getLocalPeriod(date=new Date()){
  const hour=date.getHours();
  if(hour>=6&&hour<11)return 'morning';
  if(hour>=11&&hour<16)return 'noon';
  if(hour>=16&&hour<19)return 'evening';
  return 'night';
}
export function lightingKey(period,lamp){return period==='night'?(lamp?'night-on':'night-off'):period;}
