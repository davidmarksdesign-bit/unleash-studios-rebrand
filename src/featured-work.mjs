
const TURN_HALF=.25;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

// One rotor, alternating front/back planes. Scroll decides the angle, never layout.
export function projectFrame(progress,count,paused=false){
  const units=clamp(progress,0,1)*count;
  const nearest=Math.round(units);
  const active=clamp(Math.floor(units),0,count-1);
  if(nearest<=0||nearest>=count||Math.abs(units-nearest)>=TURN_HALF||paused)
    return {active,angle:active*180,faces:[active]};
  const t=clamp((units-nearest+TURN_HALF)/(TURN_HALF*2),0,1);
  const eased=t*t*(3-2*t);
  return {active,angle:180*(nearest-1+eased),faces:[nearest-1,nearest]};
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
  if(magnitude<=Math.min(.0035,maxStep))return target;
  const eased=magnitude*(-Math.expm1(-dt/48));
  return current+Math.sign(difference)*Math.min(maxStep,eased,magnitude);
}

function mountDesktop(section,{motion,ScrollTrigger}){
  const track=section.querySelector('.work-track');
  const cards=[...section.querySelectorAll('.work-project')];
  const ribbons=[...section.querySelectorAll('[data-work-marquee]')];
  const controls=[...section.querySelectorAll('[data-work-step]')];
  const label=section.querySelector('[data-work-count]');
  if(!track||cards.length<2||!ScrollTrigger)return;
  let progress=0,target=0,raf=0,previousTime=0;
  let paused=!!motion?.paused,lastActive=-1,lastFaces='',lastTitles='';
  section.dataset.workStage='';
  function paint(p){
    const {active,angle,faces}=projectFrame(p,cards.length,paused);
    section.style.setProperty('--work-angle',angle+'deg');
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
    titles.forEach(([index,y])=>ribbons[index]?.style.setProperty('--work-title-y',y+'%'));
    if(lastActive===active)return;
    const focused=cards.some((card,i)=>i!==active&&card.contains(document.activeElement));
    if(focused)controls[active===cards.length-1?0:1]?.focus({preventScroll:true});
    cards.forEach((card,i)=>{
      card.toggleAttribute('data-work-current',i===active);
      card.inert=i!==active;
    });
    if(label)label.textContent=String(active+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
    controls.forEach(btn=>btn.setAttribute('aria-disabled',String(active+Number(btn.dataset.workStep)<0||active+Number(btn.dataset.workStep)>=cards.length)));
    lastActive=active;
  }
  function settle(value){
    cancelAnimationFrame(raf);raf=0;target=progress=value;paint(progress);
  }
  function animate(time){
    raf=0;
    progress=advanceWorkProgress(progress,target,time-previousTime,cards.length);
    previousTime=time;
    paint(progress);
    if(progress!==target)raf=requestAnimationFrame(animate);
  }
  function follow(self){
    if(paused){settle(self.progress);return;}
    target=self.progress;
    if(!raf&&progress!==target){previousTime=performance.now();raf=requestAnimationFrame(animate);}
  }
  paint(0);
  const trigger=ScrollTrigger.create({trigger:track,start:'top top',end:'bottom bottom',onUpdate:follow,onRefresh:self=>settle(self.progress)});
  settle(trigger.progress);
  function step(e){
    const next=lastActive+Number(e.currentTarget.dataset.workStep);
    if(next<0||next>=cards.length)return;
    const at=(next+.5)/cards.length;
    window.scrollTo({top:trigger.start+(trigger.end-trigger.start)*at,behavior:paused?'instant':'smooth'});
  }
  controls.forEach(btn=>btn.addEventListener('click',step));
  function sync(value){paused=value;section.toggleAttribute('data-work-paused',value);settle(trigger.progress);}
  const unsub=motion?.subscribe(sync);
  sync(paused);
  return ()=>{
    unsub?.();cancelAnimationFrame(raf);trigger.kill();
    controls.forEach(btn=>btn.removeEventListener('click',step));
    cards.forEach(card=>{card.inert=false;card.removeAttribute('data-work-current');card.removeAttribute('data-work-face');});
    ribbons.forEach(ribbon=>{ribbon.removeAttribute('data-work-title');ribbon.style.removeProperty('--work-title-y');});
    delete section.dataset.workStage;delete section.dataset.workPaused;
    section.style.removeProperty('--work-angle');
  };
}
// Scale the visual inside a fixed frame. No card heights or scroll offsets
// change, and the project links exist even when motion is disabled.
export function mountFeaturedWork(section,{gsap,motion,ScrollTrigger,reduced=false}={}){
  if(!section||!gsap||reduced)return;
  const media=gsap.matchMedia();
  media.add('(min-width: 651px) and (prefers-reduced-motion: no-preference)',()=>mountDesktop(section,{motion,ScrollTrigger}));
  media.add('(max-width: 650px)',()=>{
    const visuals=[...section.querySelectorAll('[data-work-visual]')];
    let tweens=[];
    function sync(paused){
      tweens.forEach(tween=>tween.revert());
      tweens=[];
      if(paused)return;
      tweens=visuals.map((visual,index)=>gsap.fromTo(visual,
        {scale:index===0?.88:.76},
        {scale:1,ease:'none',scrollTrigger:{
          trigger:visual.parentElement,start:'top 96%',end:'center 52%',scrub:.22
        }}));
    }
    const unsubscribe=motion?.subscribe(sync);
    sync(!!motion?.paused);
    return ()=>{
      unsubscribe?.();
      tweens.forEach(tween=>tween.revert());
      tweens=[];
    };
  });
  return ()=>media.revert();
}
