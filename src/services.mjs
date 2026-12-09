// Rows own fixed scroll zones. Expanded copy and photos never resize those zones.
export function serviceInFocus(rows, y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function mountServices(section,{motion,reduced=false}={}) {
  if(!section)return;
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
    if(reduced||motion?.paused)return;
    const next=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    if(next!==zone){zone=next;override=false;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(!reduced)zone=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
      override=true;
      setActive(active===i?-1:i);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&active>=0){override=true;setActive(-1);}
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',queue);
    motion?.subscribe(paused=>{if(!paused){override=false;queue();}});
    queue();
  }
}
