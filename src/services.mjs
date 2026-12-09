// Desktop keeps its continuous scroll zones. Phone accordion swaps wait
// until the gesture settles so viewport anchoring cannot fight momentum.
export const PHONE_SETTLE_MS=110;
const PHONE_FORWARD_SETTLE_MS=78;
export const PHONE_OPEN_MS=460, PHONE_CLOSE_MS=370;
const PHONE_SCROLL_DEADBAND=12;

export function serviceInFocus(rows,y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function phoneNextService(heads,active,height,direction,held=-1) {
  const forward=i=>height*(i===0?.55:.66);
  if(direction>0){
    if(active<0)return heads.findIndex(({top,bottom},i)=>i!==held&&top<=forward(i)&&bottom>0);
    const i=active+1,next=heads[i];
    return next&&i!==held&&next.top<=forward(i)&&next.top>-height*.46?i:-1;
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

export function forwardHeadingAnchor(top,height){
  return top<height*.29?height*.34:top;
}

function ease(progress){
  const t=Math.max(0,Math.min(1,progress));
  return t*t*(3-2*t);
}

export function phoneFoldAt(ms,openHeight,closeHeight){
  return {
    open:openHeight*ease(ms/PHONE_OPEN_MS),
    close:closeHeight*(1-ease(ms/PHONE_CLOSE_MS))
  };
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}) {
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  const media=rows.map(row=>row.querySelector('.service-media'));
  let active=-1,zone=-1,paint=0,override=false,held=-1;
  let timer=0,touching=false,settledY=window.scrollY,forwardPaint=0,pendingForward=-1;
  let fold=null,foldFrame=0;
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
  const clearFold=()=>{
    if(!fold)return;
    if(foldFrame)cancelAnimationFrame(foldFrame);
    foldFrame=0;
    for(const note of [fold.incoming,fold.outgoing]){
      if(!note)continue;
      delete note.dataset.phoneFold;
      note.style.height='';
    }
    fold=null;
  };
  const pauseFold=()=>{
    if(!fold)return;
    if(foldFrame)cancelAnimationFrame(foldFrame);
    foldFrame=0;
    fold.started=null;
    fold.originY=window.scrollY;
    fold.originClose=fold.visibleClose;
    // The new gesture sets its own reading position.
    fold.anchorDelta=0;
  };
  const tickFold=time=>{
    foldFrame=0;
    const f=fold;
    if(!f||touching)return;
    if(f.started===null)f.started=time-f.elapsed;
    f.elapsed=time-f.started;
    const {open,close}=phoneFoldAt(f.elapsed,f.openHeight,f.closeHeight);
    f.incoming.style.height=open.toFixed(2)+'px';
    if(f.outgoing)f.outgoing.style.height=close.toFixed(2)+'px';
    f.visibleClose=close;
    // Only closing content above the next heading affects its position.
    // Move the reading anchor by precisely the height removed this frame.
    const target=f.originY+close-f.originClose+f.anchorDelta*ease(f.elapsed/PHONE_OPEN_MS);
    if(Math.abs(window.scrollY-target)>1){
      f.expectedY=target;
      window.scrollTo({top:target,behavior:'instant'});
    }
    f.expectedY=window.scrollY;
    if(f.elapsed<PHONE_OPEN_MS)foldFrame=requestAnimationFrame(tickFold);
    else{
      clearFold();
      settledY=window.scrollY;
      requestAnimationFrame(onLayoutChange);
    }
  };
  const smoothForward=(index,top,anchor)=>{
    const incoming=notes[index],outgoing=notes[active];
    const body=incoming.querySelector?.('.service-note-body');
    if(!body||reduced||motion?.paused)return false;
    const closeHeight=outgoing?.getBoundingClientRect().height??0;
    if(outgoing){
      outgoing.dataset.phoneFold='closing';
      outgoing.style.height=closeHeight+'px';
    }
    incoming.dataset.phoneFold='opening';
    incoming.style.height='0px';
    setActive(index);
    const openHeight=body.scrollHeight;
    if(!openHeight){
      for(const note of [incoming,outgoing]){
        if(note){delete note.dataset.phoneFold;note.style.height='';}
      }
      return false;
    }
    fold={incoming,outgoing,openHeight,closeHeight,visibleClose:closeHeight,originClose:closeHeight,
      originY:window.scrollY,expectedY:window.scrollY,anchorDelta:top-anchor,elapsed:0,started:null};
    foldFrame=requestAnimationFrame(tickFold);
    return true;
  };
  const settlePhone=(initial=false)=>{
    timer=0;
    if(!mobile.matches||reduced||touching||motion?.paused)return;
    if(fold){
      if(!foldFrame){
        fold.originY=fold.expectedY=window.scrollY;
        fold.originClose=fold.visibleClose;
        foldFrame=requestAnimationFrame(tickFold);
      }
      return;
    }
    const delta=window.scrollY-settledY;
    if(!initial&&Math.abs(delta)<PHONE_SCROLL_DEADBAND)return;
    settledY=window.scrollY;
    if(held>=0){
      const rect=rows[held].getBoundingClientRect();
      if(rect.bottom<=0||rect.top>=innerHeight)held=-1;
    }
    const direction=initial?1:Math.sign(delta);
    const heads=buttons.map(button=>button.getBoundingClientRect());
    const caught=direction>0&&pendingForward===active+1&&pendingForward!==held
      &&rows.at(-1).getBoundingClientRect().bottom>0?pendingForward:-1;
    pendingForward=-1;
    const next=caught>=0?caught:phoneNextService(heads,active,innerHeight,direction,held);
    if(next>=0){
      const heading=buttons[next],top=heads[next].top;
      let anchor=top<62?innerHeight*(next===0?.55:.60):top;
      section.dataset.phoneForward=String(direction>0);
      if(direction>0){
        anchor=forwardHeadingAnchor(top,innerHeight);
        if(smoothForward(next,top,anchor))return;
      }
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
    if(!touching&&!reduced&&!motion?.paused){
      const delay=window.scrollY>settledY?PHONE_FORWARD_SETTLE_MS:PHONE_SETTLE_MS;
      timer=setTimeout(settlePhone,delay);
    }
  };
  const scanForward=()=>{
    forwardPaint=0;
    if(!mobile.matches||motion?.paused||window.scrollY-settledY<PHONE_SCROLL_DEADBAND)return;
    const i=active+1,button=buttons[i];
    if(!button||i===held)return;
    const {top,bottom}=button.getBoundingClientRect();
    if(top<=innerHeight*(i===0?.55:.66)&&bottom>0)pendingForward=i;
  };
  const scroll=()=>{
    if(!mobile.matches){queue();return;}
    if(fold){
      if(Math.abs(window.scrollY-fold.expectedY)>3){
        pauseFold();waitForQuiet();
      }
      return;
    }
    if(!forwardPaint)forwardPaint=requestAnimationFrame(scanForward);
    waitForQuiet();
  };
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(mobile.matches){
        held=i;pendingForward=-1;
        section.dataset.phoneForward='false';
        const measure=()=>button.getBoundingClientRect().top,top=measure();
        clearFold();
        phoneSwap(active===i?-1:i,measure,top);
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
      held=active;pendingForward=-1;
      const button=buttons[active],measure=()=>button.getBoundingClientRect().top,top=measure();
      clearFold();
      phoneSwap(-1,measure,top);
    }else{override=true;setActive(-1);}
  });
  const reset=()=>{
    clearTimeout(timer);timer=0;zone=-1;held=-1;pendingForward=-1;override=false;touching=false;
    clearFold();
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
      touching=true;pendingForward=-1;pauseFold();clearTimeout(timer);timer=0;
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
      else{clearTimeout(timer);timer=0;clearFold();requestAnimationFrame(onLayoutChange);}
    });
    reset();
  }
}
