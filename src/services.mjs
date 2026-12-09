// Desktop and mobile use stable scroll zones; phone disclosures animate their
// contents, not the height of the document under a live touch gesture.
export function serviceInFocus(rows,y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function phoneServiceZone(rows,current,height) {
  const first=rows[0],last=rows.at(-1);
  if(!first)return -1;
  const entry=height*.55,line=height*.60,reverse=height*.67;
  const lower=current===0?entry:line;
  if(current>=0&&rows[current].top>lower&&rows[current].top<=reverse)return current;
  if(first.top>entry||last.bottom<=line)return -1;
  return Math.max(0,rows.findLastIndex(({top})=>top<=line));
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}) {
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  const media=rows.map(row=>row.querySelector('.service-media'));
  let active=-1,zone=-1,paint=0,override=false;
  let phoneBounds=null,viewportHeight=0;
  const automaticPhone=()=>mobile.matches&&!reduced;
  const setMode=()=>{
    section.dataset.phoneFlow=String(automaticPhone());
    rows.forEach((row,i)=>{
      if(!media[i])return;
      if(mobile.matches){
        const body=notes[i].querySelector('.service-note-body');
        body.insertBefore(media[i],body.querySelector('.service-individual'));
      }else row.append(media[i]);
    });
  };
  setMode();
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-expanded',String(i===index));
      notes[i].setAttribute('aria-hidden',String(i!==index));
    });
  };
  const readZone=()=>{
    if(!mobile.matches)return serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    const y=window.scrollY,height=innerHeight;
    if(!phoneBounds||viewportHeight!==height){
      viewportHeight=height;
      phoneBounds=rows.map(row=>{
        const {top,bottom}=row.getBoundingClientRect();
        return {top:top+y,bottom:bottom+y};
      });
    }
    return phoneServiceZone(phoneBounds.map(({top,bottom})=>({top:top-y,bottom:bottom-y})),zone,height);
  };
  const sync=()=>{
    paint=0;
    if(reduced||motion?.paused)return;
    const next=readZone();
    if(next!==zone){zone=next;override=false;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  const invalidate=()=>{phoneBounds=null;queue();};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(!reduced)zone=readZone();
      override=true;
      setActive(active===i?-1:i);
      if(mobile.matches&&reduced)requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||active<0)return;
    override=true;setActive(-1);
    if(mobile.matches&&reduced)requestAnimationFrame(onLayoutChange);
  });
  mobile.addEventListener('change',()=>{
    zone=-1;override=false;setMode();setActive(-1);invalidate();
    requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',invalidate);
    if(typeof ResizeObserver!=='undefined'){
      const layout=new ResizeObserver(()=>{if(mobile.matches)invalidate();});
      layout.observe(section);
    }
    motion?.subscribe(paused=>{if(!paused){override=false;invalidate();}});
    queue();
  }
}
