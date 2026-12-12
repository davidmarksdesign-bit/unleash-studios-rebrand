
const TURN_HALF=.25;
const TURN_RAMP=.2;
// Keep the original turn window and holds. Ramp the angular velocity
// at the shoulders, but carry it evenly through the face handoff.
function turnEase(t){
  const velocity=1/(1-TURN_RAMP);
  if(t<TURN_RAMP)return velocity*t*t/(2*TURN_RAMP);
  if(t>1-TURN_RAMP)return 1-velocity*(1-t)*(1-t)/(2*TURN_RAMP);
  return velocity*(t-TURN_RAMP/2);
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

// One rotor, alternating front/back planes. Scroll decides the angle, never layout.
export function projectFrame(progress,count,paused=false,momentum=0){
  const units=clamp(progress,0,1)*count;
  const nearest=Math.round(units);
  const active=clamp(Math.floor(units),0,count-1);
  const spin=clamp(units-.5,0,count-1)*180;
  const mix=angle=>angle+(spin-angle)*(paused?0:clamp(momentum,0,1));
  if(nearest<=0||nearest>=count||Math.abs(units-nearest)>=TURN_HALF||paused)
    return {active,angle:mix(active*180),faces:[active]};
  const t=clamp((units-nearest+TURN_HALF)/(TURN_HALF*2),0,1);
  const eased=turnEase(t);
  return {active,angle:mix(180*(nearest-1+eased)),faces:[nearest-1,nearest]};
}

// One clipped stripe, with its rows two stripe-heights apart. Keeping the
// title timing separate lets the outgoing lettering clear before the card edge.
export function marqueeFrame(progress,count,paused=false){
  const units=clamp(progress,0,1)*count;
  const active=clamp(Math.floor(units),0,count-1);
  const edge=Math.round(units);
  if(paused||edge<=0||edge>=count||Math.abs(units-edge)>=TURN_HALF)
    return [[active,0]];
  const t=clamp((units-edge+TURN_HALF)/(TURN_HALF*2),0,1);
  const travel=204*(.87*t+.13*t*t*(3-2*t));
  return [[edge-1,-travel],[edge,204-travel]];
}


// Keep tiny wheel/trackpad moves responsive; meter larger jumps across
// multiple rendered frames. One playhead controls both card and title.
export function advanceWorkProgress(current,target,elapsedMs,count){
  const dt=clamp(elapsedMs,0,32);
  const difference=target-current;
  const magnitude=Math.abs(difference);
  const maxStep=dt*.0032/count;
  if(magnitude<=Math.min(.00025/count,maxStep))return target;
  const eased=magnitude*(-Math.expm1(-dt/48));
  return current+Math.sign(difference)*Math.min(maxStep,eased,magnitude);
}

// A brisk flick carries angular speed through the otherwise flat reading holds.
export function advanceWorkMomentum(current,speed,elapsedMs){
  const dt=clamp(elapsedMs,0,32);
  const target=clamp((Math.abs(speed)-.65)/1.55,0,1);
  const next=current+(target-current)*(-Math.expm1(-dt/(target>current?38:115)));
  return target===0&&next<.012?0:next;
}

function mountStage(section,{motion,ScrollTrigger}){
  const track=section.querySelector('.work-track');
  const cards=[...section.querySelectorAll('.work-project')];
  const ribbons=[...section.querySelectorAll('[data-work-marquee]')];
  const stage=section.querySelector('.work-stage');
  if(!track||!stage||cards.length<2||!ScrollTrigger)return;
  stage.tabIndex=0;
  stage.setAttribute('aria-describedby','work-keyboard-help');
  let progress=0,target=0,raf=0,previousTime=0,momentum=0;
  let paused=!!motion?.paused,lastActive=-1,lastFaces='',lastTitles='',lastAngle;
  const lastOffsets=[];
  section.dataset.workStage='';
  function paint(p){
    const {active,angle,faces}=projectFrame(p,cards.length,paused,momentum);
    if(lastAngle!==angle){
      section.style.setProperty('--work-angle',angle+'deg');
      lastAngle=angle;
    }
    const key=faces.join(',');
    if(lastFaces!==key){
      cards.forEach((card,i)=>card.toggleAttribute('data-work-face',faces.includes(i)));
      lastFaces=key;
    }
    const titles=marqueeFrame(p,cards.length,paused);
    const titleKey=titles.map(title=>title[0]).join(',');
    if(lastTitles!==titleKey){
      ribbons.forEach((ribbon,i)=>ribbon.toggleAttribute('data-work-title',titles.some(([index])=>index===i)));
      lastTitles=titleKey;
    }
    titles.forEach(([index,y])=>{
      if(lastOffsets[index]===y)return;
      ribbons[index]?.style.setProperty('--work-title-y',y+'%');
      lastOffsets[index]=y;
    });
    if(lastActive===active)return;
    const focused=cards.some((card,i)=>i!==active&&card.contains(document.activeElement));
    if(focused)stage.focus({preventScroll:true});
    cards.forEach((card,i)=>{
      card.toggleAttribute('data-work-current',i===active);
      card.inert=i!==active;
    });
    lastActive=active;
  }
  function settle(value){
    cancelAnimationFrame(raf);raf=0;momentum=0;target=progress=value;paint(progress);
  }
  function animate(time){
    raf=0;
    const dt=clamp(time-previousTime,0,32);
    const next=advanceWorkProgress(progress,target,dt,cards.length);
    const speed=dt>0?(next-progress)*cards.length*1000/dt:0;
    momentum=advanceWorkMomentum(momentum,speed,dt);
    progress=next;
    previousTime=time;
    paint(progress);
    if(progress!==target||momentum>0)raf=requestAnimationFrame(animate);
  }
  function follow(self){
    if(paused){settle(self.progress);return;}
    target=self.progress;
    if(!raf&&progress!==target){previousTime=performance.now();raf=requestAnimationFrame(animate);}
  }
  paint(0);
  const trigger=ScrollTrigger.create({trigger:track,start:'top top',end:'bottom bottom',onUpdate:follow,onRefresh:self=>settle(self.progress)});
  settle(trigger.progress);
  function step(event){
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const direction=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
    const next=lastActive+direction;
    if(!direction||next<0||next>=cards.length)return;
    event.preventDefault();
    const at=(next+.5)/cards.length;
    window.scrollTo({top:trigger.start+(trigger.end-trigger.start)*at,behavior:paused?'instant':'smooth'});
  }
  stage.addEventListener('keydown',step);
  function sync(value){paused=value;section.toggleAttribute('data-work-paused',value);settle(trigger.progress);}
  const unsub=motion?.subscribe(sync);
  sync(paused);
  return ()=>{
    unsub?.();cancelAnimationFrame(raf);trigger.kill();
    stage.removeEventListener('keydown',step);
    stage.removeAttribute('tabindex');stage.removeAttribute('aria-describedby');
    cards.forEach(card=>{card.inert=false;card.removeAttribute('data-work-current');card.removeAttribute('data-work-face');});
    ribbons.forEach(ribbon=>{ribbon.removeAttribute('data-work-title');ribbon.style.removeProperty('--work-title-y');});
    delete section.dataset.workStage;delete section.dataset.workPaused;
    section.style.removeProperty('--work-angle');
  };
}
// Without motion, the same project content remains in normal document flow.
export function mountFeaturedWork(section,{gsap,motion,ScrollTrigger,reduced=false}={}){
  if(!section||!gsap||reduced)return;
  const media=gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)',()=>mountStage(section,{motion,ScrollTrigger}));
  return ()=>media.revert();
}
