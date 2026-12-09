// Desktop keeps its continuous scroll zones. Phone accordion swaps wait
// until the gesture settles so viewport anchoring cannot fight momentum.
export const PHONE_SETTLE_MS=110;
const PHONE_SCROLL_DEADBAND=12;

export function serviceInFocus(rows,y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function phoneNextService(heads,active,height,direction,held=-1) {
  const forward=i=>height*(i===0?.55:.60);
  if(direction>0){
    if(active<0)return heads.findIndex(({top,bottom},i)=>i!==held&&top<=forward(i)&&bottom>0);
    const i=active+1,next=heads[i];
    return next&&i!==held&&next.top<=forward(i)&&next.top>-height*.24?i:-1;
  }
  const line=height*.42;
  if(active>=0){
    const i=active-1,previous=heads[i];
    return previous&&i!==held&&previous.top>=line&&previous.top<height*.88?i:-1;
  }
  for(let i=heads.length-1;i>=0;i--){
    if(i!==held&&heads[i].top>=line&&heads[i].top<height*.88)return i;
  }
  return -1;
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}) {
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  const media=rows.map(row=>row.querySelector('.service-media'));
  let active=-1,zone=-1,paint=0,override=false,held=-1;
  let timer=0,touching=false,settledY=window.scrollY;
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
  const setActive=index=>{
    if(index===active)return;
    active=index;
    section.dataset.active=rows[index]?.dataset.service??'none';
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-expanded',String(i===index));
      notes[i].setAttribute('aria-hidden',String(i!==index));
    });
  };
  const phoneSwap=(index,measure,screenTop)=>{
    clearTimeout(timer);timer=0;
    setActive(index);
    if(measure){
      const correction=measure()-screenTop;
      if(Math.abs(correction)>1)window.scrollTo({top:window.scrollY+correction,behavior:'instant'});
    }
    // A scroll event from the anchor correction must not reverse the swap.
    settledY=window.scrollY;
    requestAnimationFrame(onLayoutChange);
  };
  const settlePhone=(initial=false)=>{
    timer=0;
    if(!mobile.matches||reduced||touching||motion?.paused)return;
    const delta=window.scrollY-settledY;
    if(!initial&&Math.abs(delta)<PHONE_SCROLL_DEADBAND)return;
    settledY=window.scrollY;
    if(held>=0){
      const rect=rows[held].getBoundingClientRect();
      if(rect.bottom<=0||rect.top>=innerHeight)held=-1;
    }
    const direction=initial?1:Math.sign(delta);
    const heads=buttons.map(button=>button.getBoundingClientRect());
    const next=phoneNextService(heads,active,innerHeight,direction,held);
    if(next>=0){
      const heading=buttons[next],top=heads[next].top;
      const anchor=top<62?innerHeight*(next===0?.55:.60):top;
      phoneSwap(next,()=>heading.getBoundingClientRect().top,anchor);
      return;
    }
    if(active<0)return;
    const row=rows[active],bounds=row.getBoundingClientRect();
    if(bounds.bottom<=0){
      phoneSwap(-1,()=>row.getBoundingClientRect().bottom,bounds.bottom);
    }else if(bounds.top>=innerHeight)phoneSwap(-1);
  };
  const sync=()=>{
    paint=0;
    if(mobile.matches||reduced||motion?.paused)return;
    const next=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    if(next!==zone){zone=next;override=false;}
    if(!override)setActive(zone);
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(sync);};
  const waitForQuiet=()=>{
    clearTimeout(timer);timer=0;
    if(!touching&&!reduced&&!motion?.paused)timer=setTimeout(settlePhone,PHONE_SETTLE_MS);
  };
  const scroll=()=>{if(mobile.matches)waitForQuiet();else queue();};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(mobile.matches){
        held=i;
        const measure=()=>button.getBoundingClientRect().top;
        phoneSwap(active===i?-1:i,measure,measure());
        return;
      }
      if(!reduced)zone=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
      override=true;
      setActive(active===i?-1:i);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||active<0)return;
    if(mobile.matches){
      held=active;
      const button=buttons[active],measure=()=>button.getBoundingClientRect().top;
      phoneSwap(-1,measure,measure());
    }else{override=true;setActive(-1);}
  });
  const reset=()=>{
    clearTimeout(timer);timer=0;zone=-1;held=-1;override=false;touching=false;
    settledY=window.scrollY;
    if(!reduced){
      if(mobile.matches)requestAnimationFrame(()=>settlePhone(true));
      else queue();
    }
  };
  mobile.addEventListener('change',()=>{
    setActive(-1);placeMedia();reset();
    requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',scroll,{passive:true});
    addEventListener('resize',()=>{if(!mobile.matches)queue();});
    addEventListener('touchstart',()=>{
      if(!mobile.matches)return;
      touching=true;clearTimeout(timer);timer=0;
    },{passive:true});
    const release=event=>{
      if(!mobile.matches||event.touches.length)return;
      touching=false;waitForQuiet();
    };
    addEventListener('touchend',release,{passive:true});
    addEventListener('touchcancel',release,{passive:true});
    section.dataset.phoneStill=String(!!motion?.paused);
    motion?.subscribe(paused=>{
      section.dataset.phoneStill=String(paused);
      if(!paused)reset();
      else{clearTimeout(timer);timer=0;}
    });
    reset();
  }
}
