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
  const phoneOpen=new Set();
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
  const setPhone=(index,open)=>{
    if(open)phoneOpen.add(index);
    else phoneOpen.delete(index);
    paintRow(index,open);
  };
  const syncPhone=()=>{
    if(held>=0&&!inView(rows[held].getBoundingClientRect()))held=-1;
    let changed=false;
    for(const index of phoneOpen){
      const row=rows[index],bounds=row.getBoundingClientRect();
      if(inView(bounds))continue;
      if(bounds.bottom<=0){
        preserve(()=>row.getBoundingClientRect().bottom,()=>setPhone(index,false));
      }else setPhone(index,false);
      changed=true;
    }
    if(held<0){
      const next=buttons.findIndex((button,i)=>{
        if(phoneOpen.has(i)||[...phoneOpen].some(index=>index>i))return false;
        const {top,bottom}=button.getBoundingClientRect();
        // Strategy retains its cue. Later headings open without waiting for
        // the preceding panel's last lines to leave the screen.
        return bottom>0&&top<=innerHeight*(i===0?.55:.60);
      });
      if(next>=0){setPhone(next,true);changed=true;}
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
      const open=!phoneOpen.has(i);
      const update=()=>{
        for(const index of phoneOpen)if(index!==i)setPhone(index,false);
        setPhone(i,open);
      };
      // Keep the tapped heading still when a panel above it closes.
      if([...phoneOpen].some(index=>index<i)){
        preserve(()=>button.getBoundingClientRect().top,update);
      }else update();
      requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(mobile.matches){
      const focused=rows.findIndex(row=>row.contains(event.target));
      const index=phoneOpen.has(focused)?focused:Math.max(-1,...phoneOpen);
      if(index>=0){
        held=index;
        setPhone(index,false);
        requestAnimationFrame(onLayoutChange);
      }
    }else if(active>=0){override=true;setActive(-1);}
  });
  mobile.addEventListener('change',()=>{
    for(const index of phoneOpen)setPhone(index,false);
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
