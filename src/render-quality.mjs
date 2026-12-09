// Keep a device-pixel budget, not a fixed low-resolution mobile canvas.
// Desktop retains its original profile; adaptation is only for phones/touch.
const MOBILE_PIXEL_BUDGET=2_050_000;
export const SCROLL_SETTLE_MS=300;
export function renderRatio({width,height,dpr,mobile,moving,slow=false,servicesVisible=false,folding=false}){
  if(!mobile)return Math.min(dpr,1.7);
  const cap=folding?1.10:moving?(slow||servicesVisible?1.35:1.75):(slow?2:2.5);
  return Math.min(dpr,cap,Math.sqrt(MOBILE_PIXEL_BUDGET/Math.max(1,width*height)));
}
