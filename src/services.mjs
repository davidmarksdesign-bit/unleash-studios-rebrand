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
  let phoneActive=-1,phoneY=null,phoneTops=[],phoneDrift=0;
  const media=rows.map(row=>row.querySelector('.service-media'));
  const placeMedia=()=>{
    rows.forEach((row,i)=>{
      if(!media[i])return;
      if(mobile.matches){
        const body=notes[i].querySelector('.service-note-body');
        body.insertBefore(media[i],body.querySelector('.service-individual'));
      }else row.append(media[i]);
    });
  };
  placeMedia();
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
  // The phone layout disables native scroll anchoring. Apply exactly one
  // absolute correction after both panels have changed size.
  const preserve=(measure,update,screenTop=measure())=>{
    update();
    const offset=measure()-screenTop;
    if(Math.abs(offset)>1)window.scrollTo({top:window.scrollY+offset,behavior:'instant'});
  };
  const rememberPhone=()=>{
    phoneY=window.scrollY;
    phoneTops=buttons.map(button=>button.getBoundingClientRect().top);
  };
  const setPhone=index=>{
    if(index===phoneActive)return;
    if(phoneActive>=0)paintRow(phoneActive,false);
    phoneActive=index;
    if(index>=0)paintRow(index,true);
  };
  const cue=index=>Math.round(innerHeight*(index===0?.55:.60));
  const syncPhone=()=>{
    // Don't change panels while their headings are moving due to the slide.
    if(notes[phoneActive]?.getAnimations?.().some(animation=>
      animation.transitionProperty==='grid-template-rows'&&animation.playState==='running'
    ))return;
    const y=window.scrollY,delta=phoneY===null?0:y-phoneY;
    const direction=phoneY===null?1:Math.sign(delta);
    if(delta>0)phoneDrift=Math.max(0,phoneDrift)+delta;
    if(delta<0)phoneDrift=Math.min(0,phoneDrift)+delta;
    if(held>=0&&!inView(rows[held].getBoundingClientRect()))held=-1;
    const heads=buttons.map(button=>button.getBoundingClientRect());
    let next=-1,changed=false;
    if(held<0&&direction>0){
      next=heads.findIndex(({top,bottom},i)=>{
        if(i<=phoneActive||top>cue(i))return false;
        // Recover a heading crossed between paint frames during a fast swipe.
        return bottom>0||(phoneActive>=0&&phoneTops[i]>cue(i)&&top>-innerHeight*.5);
      });
    }else if(held<0&&direction<0&&phoneDrift<=-12){
      const line=Math.round(innerHeight*.42);
      for(let i=(phoneActive<0?heads.length:phoneActive)-1;i>=0;i--){
        const top=heads[i].top;
        if(top>=line&&(top<innerHeight*.68||(top<innerHeight*1.2&&phoneTops[i]<line))){
          next=i;
          break;
        }
      }
    }
    if(next>=0){
      const heading=buttons[next],top=heads[next].top;
      // Keep the reveal in view even if a frame arrives past the heading.
      preserve(()=>heading.getBoundingClientRect().top,()=>setPhone(next),
        top<0||top>=innerHeight?(direction<0?Math.round(innerHeight*.42):cue(next)):top);
      changed=true;
    }else if(phoneActive>=0){
      const row=rows[phoneActive],bounds=row.getBoundingClientRect();
      if(!inView(bounds)){
        if(bounds.bottom<=0){
          preserve(()=>row.getBoundingClientRect().bottom,()=>setPhone(-1));
        }else setPhone(-1);
        changed=true;
      }
    }
    // A compensation scroll event is not a gesture in the opposite direction.
    rememberPhone();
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
      rememberPhone();
      requestAnimationFrame(onLayoutChange);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(mobile.matches){
      if(phoneActive>=0){
        held=phoneActive;
        setPhone(-1);
        rememberPhone();
        requestAnimationFrame(onLayoutChange);
      }
    }else if(active>=0){override=true;setActive(-1);}
  });
  const slideSettled=event=>{
    if(!mobile.matches||event.propertyName!=='grid-template-rows'||!notes.includes(event.target))return;
    requestAnimationFrame(onLayoutChange);
    queue();
  };
  section.addEventListener('transitionend',slideSettled);
  section.addEventListener('transitioncancel',slideSettled);
  mobile.addEventListener('change',()=>{
    placeMedia();
    setPhone(-1);
    phoneY=null;phoneTops=[];phoneDrift=0;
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
