// Keep a device-pixel budget, not a fixed low-resolution mobile canvas.
// Desktop retains its original profile; adaptation is only for phones/touch.
const MOBILE_PIXEL_BUDGET=2_050_000;
export const SCROLL_SETTLE_MS=300;
export function renderRatio({width,height,dpr,mobile,moving,slow=false,servicesVisible=false}){
  if(!mobile)return Math.min(dpr,1.7);
  const cap=moving?(slow||servicesVisible?1.35:1.75):(slow?2:2.5);
  return Math.min(dpr,cap,Math.sqrt(MOBILE_PIXEL_BUDGET/Math.max(1,width*height)));
}

// Keep render targets allocated at a stable resolution during a mobile fold.
// Only a real viewport resize or an uninitialized buffer can bypass the hold.
export function holdRenderBuffer({folding,force=false,currentRatio=0}){
  return folding&&!force&&currentRatio>0;
}
