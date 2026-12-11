// Shared timing for physical-object focus and return.
export const FOCUS_DURATION_MS=1000;
export function focusEase(value){
 const t=Math.max(0,Math.min(1,value));
 return t*t*t*(t*(t*6-15)+10);
}
export const FOCUS_CSS_EASING='linear('+Array.from({length:41},(_,i)=>focusEase(i/40).toFixed(6)).join(',')+')';
