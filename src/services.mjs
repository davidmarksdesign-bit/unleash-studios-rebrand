// Desktop uses fixed scroll zones. Phones reveal full-width, in-flow panels.
export function serviceInFocus(rows, y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}) {
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const isAutomatic=()=>!reduced&&!mobile.matches;
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  let active=-1,zone=-1,paint=0,override=false,held=-1;
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-expanded',String(i===index));
      notes[i].setAttribute('aria-hidden',String(i!==index));
    });
  };
  const inView=({top,bottom})=>bottom>0&&top<innerHeight;
  // Keep the user's viewport stable when removing content they've scrolled past.
  // Reading the bounds again also accounts for any native browser scroll anchoring.
  const preserve=(measure,update)=>{
    const before=measure();
    update();
    const offset=measure()-before;
    if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'});
  };
  const closePhone=()=>{
    const row=rows[active];
    const bounds=row.getBoundingClientRect();
    if(bounds.bottom<=0){
      preserve(()=>row.getBoundingClientRect().bottom,()=>setActive(-1));
    }else setActive(-1);
    requestAnimationFrame(onLayoutChange);
  };
  const syncPhone=()=>{
    if(held>=0){
      if(inView(rows[held].getBoundingClientRect()))return;
      held=-1;
    }
    if(active>=0){
      // Even a tall panel stays open until its last line has left the viewport.
      if(inView(rows[active].getBoundingClientRect()))return;
      closePhone();
    }
    const next=rows.findIndex(row=>{
      const {top,bottom}=row.getBoundingClientRect();
      // An open panel may have pushed the next heading past the cue before
      // it was safe to close. Reveal that heading if it is still visible.
      return top<=innerHeight*.55&&bottom>0;
    });
    if(next>=0){
      setActive(next);
      requestAnimationFrame(onLayoutChange);
    }
  };
  const sync=()=>{
    paint=0;
    if(reduced||motion?.paused)return;
    if(mobile.matches){syncPhone();return;}
    const next=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    if(next!==zone){zone=next;override=false;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(isAutomatic())zone=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
      override=true;
      const next=active===i?-1:i;
      if(!mobile.matches){setActive(next);return;}
      held=i;
      // Keep the tapped heading still when a panel above it closes.
      if(active>=0&&active<i){
        preserve(()=>button.getBoundingClientRect().top,()=>setActive(next));
      }else setActive(next);
      requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&active>=0){
      override=true;
      if(mobile.matches)held=active;
      setActive(-1);
      if(mobile.matches)requestAnimationFrame(onLayoutChange);
    }
  });
  mobile.addEventListener('change',()=>{
    zone=-1;held=-1;override=false;setActive(-1);
    queue();requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',queue);
    motion?.subscribe(paused=>{if(!paused){override=false;queue();}});
    queue();
  }
}
