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

// Keep the visible tail and leading edge readable at a boundary. Only the
// accent changes at the focus line; content exits at the viewport edge.
export function phoneNoteVisible({top,bottom},y,height) {
  return top<y+height+12&&bottom>y-12;
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}) {
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  const media=rows.map(row=>row.querySelector('.service-media'));
  let active=-1,zone=-1,paint=0,override=false;
  let phoneBounds=null,phoneNotes=null,viewportHeight=0;
  const shown=rows.map(()=>false);
  let phoneOverride=null;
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
  const setDisclosure=(i,open)=>{
    if(shown[i]===open)return;
    shown[i]=open;
    buttons[i].setAttribute('aria-expanded',String(open));
    notes[i].setAttribute('aria-hidden',String(!open));
  };
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((_,i)=>setDisclosure(i,i===index));
  };
  const readZone=()=>{
    if(!mobile.matches)return serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    const y=window.scrollY,height=innerHeight;
    if(!phoneBounds||viewportHeight!==height){
      viewportHeight=height;
      const pageBounds=element=>{
        const {top,bottom}=element.getBoundingClientRect();
        return {top:top+y,bottom:bottom+y};
      };
      phoneBounds=rows.map(pageBounds);
      phoneNotes=notes.map(pageBounds);
    }
    return phoneServiceZone(phoneBounds.map(({top,bottom})=>({top:top-y,bottom:bottom-y})),zone,height);
  };
  const paintPhone=()=>{
    const {scrollY:y}=window,height=innerHeight;
    const current=phoneOverride?.open?phoneOverride.index
      :phoneOverride?.index===zone?-1:zone;
    active=current;
    const slug=rows[current]?.dataset.service??'none';
    if(section.dataset.active!==slug)section.dataset.active=slug;
    rows.forEach((row,i)=>{
      const focused=i===current;
      const flag=String(focused);
      if(row.dataset.current!==flag)row.dataset.current=flag;
      const open=phoneOverride?.index===i?phoneOverride.open
        :i===zone||phoneNoteVisible(phoneNotes[i],y,height);
      setDisclosure(i,open);
    });
  };
  const sync=()=>{
    paint=0;
    if(reduced||(motion?.paused&&!automaticPhone()))return;
    const next=readZone();
    if(next!==zone){zone=next;override=false;phoneOverride=null;}
    if(automaticPhone()){paintPhone();return;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  const invalidate=()=>{phoneBounds=null;queue();};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(!reduced)zone=readZone();
      if(automaticPhone()){
        phoneOverride={index:i,open:!shown[i]};
        paintPhone();
        return;
      }
      override=true;
      setActive(active===i?-1:i);
      if(mobile.matches&&reduced)requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(automaticPhone()){
      const focused=buttons.indexOf(event.target);
      const index=focused>=0?focused:active;
      if(index<0||!shown[index])return;
      phoneOverride={index,open:false};
      paintPhone();
      return;
    }
    if(active<0)return;
    override=true;setActive(-1);
    if(mobile.matches&&reduced)requestAnimationFrame(onLayoutChange);
  });
  mobile.addEventListener('change',()=>{
    zone=-1;override=false;phoneOverride=null;active=-1;
    rows.forEach((row,i)=>{delete row.dataset.current;setDisclosure(i,false);});
    section.dataset.active='none';
    setMode();invalidate();
    requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',invalidate);
    if(typeof ResizeObserver!=='undefined'){
      const layout=new ResizeObserver(()=>{if(mobile.matches)invalidate();});
      layout.observe(section);
    }
    section.dataset.phoneStill=String(!!motion?.paused);
    motion?.subscribe(paused=>{
      section.dataset.phoneStill=String(paused);
      if(!paused){override=false;phoneOverride=null;invalidate();}
      else if(automaticPhone())queue();
    });
    queue();
  }
}
