// Desktop uses fixed scroll zones. At phone widths the rows are manual disclosures.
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
  let active=-1,zone=-1,paint=0,override=false;
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-expanded',String(i===index));
      notes[i].setAttribute('aria-hidden',String(i!==index));
    });
  };
  const sync=()=>{
    paint=0;
    if(!isAutomatic()||motion?.paused)return;
    const next=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    if(next!==zone){zone=next;override=false;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(isAutomatic())zone=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
      override=true;
      const switchingDown=mobile.matches&&active>=0&&active<i;
      const top=switchingDown?button.getBoundingClientRect().top:0;
      setActive(active===i?-1:i);
      if(mobile.matches){
        // Keep the tapped heading still when a panel above it closes.
        if(switchingDown){
          const offset=button.getBoundingClientRect().top-top;
          if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'});
        }
        requestAnimationFrame(onLayoutChange);
      }
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&active>=0){
      override=true;setActive(-1);
      if(mobile.matches)requestAnimationFrame(onLayoutChange);
    }
  });
  mobile.addEventListener('change',()=>{
    zone=-1;override=false;setActive(-1);
    queue();requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',queue);
    motion?.subscribe(paused=>{if(!paused){override=false;queue();}});
    queue();
  }
}
