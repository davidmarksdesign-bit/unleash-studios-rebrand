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
  let phoneActive=-1;
  const paintRow=(index,open)=>{
    buttons[index].setAttribute('aria-expanded',String(open));
    notes[index].setAttribute('aria-hidden',String(!open));
  };
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((_,i)=>paintRow(i,i===index));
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
  const setPhone=index=>{
    if(index===phoneActive)return;
    if(phoneActive>=0)paintRow(phoneActive,false);
    phoneActive=index;
    if(index>=0)paintRow(index,true);
  };
  const syncPhone=()=>{
    if(held>=0&&!inView(rows[held].getBoundingClientRect()))held=-1;
    let changed=false;
    if(phoneActive>=0){
      const row=rows[phoneActive],bounds=row.getBoundingClientRect();
      if(!inView(bounds)){
        if(bounds.bottom<=0){
          preserve(()=>row.getBoundingClientRect().bottom,()=>setPhone(-1));
        }else setPhone(-1);
        changed=true;
      }
    }
    if(held<0){
      const next=buttons.findIndex((button,i)=>{
        // Don't reopen the panel immediately above an active one after
        // collapsing it has brought its heading back into the viewport.
        if(i<=phoneActive)return false;
        const {top,bottom}=button.getBoundingClientRect();
        return bottom>0&&top<=innerHeight*(i===0?.55:.60);
      });
      if(next>=0){
        if(phoneActive>=0){
          const heading=buttons[next];
          preserve(()=>heading.getBoundingClientRect().top,()=>setPhone(next));
        }else setPhone(next);
        changed=true;
      }
    }
    if(changed)requestAnimationFrame(onLayoutChange);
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
      if(!mobile.matches){setActive(active===i?-1:i);return;}
      held=i;
      const next=phoneActive===i?-1:i;
      // Keep the tapped heading still when a panel above it closes.
      if(phoneActive>=0&&phoneActive<i){
        preserve(()=>button.getBoundingClientRect().top,()=>setPhone(next));
      }else setPhone(next);
      requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(mobile.matches){
      if(phoneActive>=0){
        held=phoneActive;
        setPhone(-1);
        requestAnimationFrame(onLayoutChange);
      }
    }else if(active>=0){override=true;setActive(-1);}
  });
  mobile.addEventListener('change',()=>{
    setPhone(-1);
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
