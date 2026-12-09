// Desktop keeps its continuous scroll zones. Phone accordion swaps wait
// until the gesture settles so viewport anchoring cannot fight momentum.
export const PHONE_SETTLE_MS=110;
const PHONE_FORWARD_SETTLE_MS=78;
export const PHONE_FORWARD_CUE=.50;
const FOLD_EASE='cubic-bezier(.42,0,.25,1)';
export const PHONE_OPEN_MS=460, PHONE_CLOSE_MS=370;
const PHONE_SCROLL_DEADBAND=12;
const PHONE_TAIL_GRACE=.05;
const PHONE_INTRO_LINE=.29;

export function serviceInFocus(rows,y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function phoneNextService(heads,active,height,direction,held=-1) {
  const forward=i=>height*(i===0?.55:PHONE_FORWARD_CUE);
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

export function phoneFoldPlan(openHeight,closeHeight){
  return {
    opening:['0px',openHeight+'px'],closing:[closeHeight+'px','0px'],
    balance:['0px',closeHeight+'px']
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
  let fold=null,forwardFloor=-Infinity,nextForwardCue=-Infinity;
  const forwardReady=()=>window.scrollY>=Math.max(forwardFloor,nextForwardCue)-1;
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
    const current=fold;fold=null;
    delete section.dataset.phoneFolding;
    for(const animation of current.animations){
      animation.onfinish=null;
      animation.cancel();
    }
    current.spacer?.remove();
    for(const note of [current.incoming,current.outgoing]){
      if(!note)continue;
      delete note.dataset.phoneFold;
      note.style.height='';
    }
  };
  const closeDevelopmentOutsideView=()=>{
    if(active!==rows.length-1||active<0)return false;
    const row=rows[active],measure=()=>row.getBoundingClientRect().bottom;
    const bottom=measure();
    if(bottom>0)return false;
    phoneSwap(-1,measure,bottom);
    return true;
  };
  const finishFold=()=>{
    if(!fold?.done)return;
    const {heading,anchor,index}=fold;
    const top=heading.getBoundingClientRect().top;
    // Allow a little overshoot: the same flick can carry the whole new
    // panel above the viewport before its fold has even finished.
    // Don't intercept a later gesture or a genuine scroll to the footer.
    const tail=rows[index].getBoundingClientRect().bottom;
    const introLine=(index===0?.22:PHONE_INTRO_LINE)*innerHeight;
    const recover=!fold.newGesture&&top<introLine&&tail>-innerHeight*PHONE_TAIL_GRACE
      ?innerHeight*.34:null;
    // Resize exactly once after the paired animations. The temporary spacer
    // has offset every lost pixel above the incoming heading until now.
    clearFold();
    const target=Math.max(top,anchor??top,recover??top);
    const offset=heading.getBoundingClientRect().top-target;
    if(Math.abs(offset)>1)window.scrollTo({top:window.scrollY+offset,behavior:'instant'});
    settledY=window.scrollY;
    forwardFloor=settledY+Math.min(96,innerHeight*.12);
    // Set the next cue in the settled layout. Neither the outgoing fold's
    // height change nor its corrective scroll can satisfy this new cue.
    nextForwardCue=buttons[index+1]
      ?settledY+buttons[index+1].getBoundingClientRect().top-innerHeight*PHONE_FORWARD_CUE
      :-Infinity;
    if(!closeDevelopmentOutsideView())requestAnimationFrame(onLayoutChange);
  };
  const smoothForward=(index,top,anchor)=>{
    const incoming=notes[index],outgoing=notes[active];
    const body=incoming.querySelector?.('.service-note-body');
    if(!body||!incoming.animate||typeof document==='undefined'||reduced||motion?.paused)return false;
    clearTimeout(timer);timer=0;pendingForward=-1;
    const closeHeight=outgoing?.getBoundingClientRect().height??0;
    const spacer=closeHeight>0?document.createElement('div'):null;
    if(spacer){
      spacer.className='service-fold-balance';
      spacer.setAttribute('aria-hidden','true');
      // The balance belongs between offers, not above the entire section.
      // This keeps earlier headings from moving as the outgoing panel folds.
      rows[active].after(spacer);
    }
    if(outgoing){
      outgoing.dataset.phoneFold='closing';
      outgoing.style.height=closeHeight+'px';
    }
    incoming.dataset.phoneFold='opening';
    incoming.style.height='0px';
    setActive(index);
    const openHeight=body.scrollHeight;
    const state={incoming,outgoing,spacer,heading:buttons[index],anchor:anchor!==top?anchor:null,
      index,animations:[],done:false,newGesture:false};
    fold=state;
    section.dataset.phoneFolding='true';
    if(!openHeight){clearFold();return false;}
    const plan=phoneFoldPlan(openHeight,closeHeight);
    const animate=(el,height,duration)=>el.animate({height},{duration,easing:FOLD_EASE,fill:'forwards'});
    if(spacer)state.animations.push(animate(outgoing,plan.closing,PHONE_CLOSE_MS),animate(spacer,plan.balance,PHONE_CLOSE_MS));
    const reveal=animate(incoming,plan.opening,PHONE_OPEN_MS);
    state.animations.push(reveal);
    const start=document.timeline?.currentTime;
    if(Number.isFinite(start))for(const animation of state.animations)animation.startTime=start;
    reveal.onfinish=()=>{
      if(fold!==state)return;
      state.done=true;
      // With no outgoing panel or recovery offset, cleanup doesn't move
      // any heading. Don't leave Strategy's completed fold locked until
      // iOS sends a touch end: the next cue may arrive within that swipe.
      if(!spacer&&state.anchor===null)finishFold();
      else waitForQuiet();
    };
    return true;
  };
  const settlePhone=(initial=false)=>{
    timer=0;
    if(!mobile.matches||reduced||touching||motion?.paused)return;
    if(fold){finishFold();return;}
    const delta=window.scrollY-settledY;
    if(delta>=0&&closeDevelopmentOutsideView())return;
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
    const next=active>=0&&direction>0&&!forwardReady()?-1
      :caught>=0?caught:phoneNextService(heads,active,innerHeight,direction,held);
    if(next>=0){
      const heading=buttons[next],top=heads[next].top;
      let anchor=top<62?innerHeight*(next===0?.55:.60):top;
      section.dataset.phoneForward=String(direction>0);
      if(direction>0){
        anchor=forwardHeadingAnchor(top,innerHeight);
        if(smoothForward(next,top,anchor))return;
      }
      phoneSwap(next,()=>heading.getBoundingClientRect().top,anchor);
      if(direction<0){forwardFloor=-Infinity;nextForwardCue=-Infinity;}
      return;
    }
    if(active<0)return;
    const row=rows[active],bounds=row.getBoundingClientRect();
    // While moving down, intermediate offers only close as part of a
    // handoff. If the entire Services area was skipped, clear its state.
    if(direction>0&&bounds.bottom<=0&&rows.at(-1).getBoundingClientRect().bottom<=0){
      const last=rows.at(-1),measure=()=>last.getBoundingClientRect().bottom;
      phoneSwap(-1,measure,measure());
    }else if(direction<0&&bounds.top>=innerHeight)phoneSwap(-1);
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
    if(fold||!mobile.matches||motion?.paused||window.scrollY-settledY<PHONE_SCROLL_DEADBAND)return;
    const i=active+1,button=buttons[i];
    if(!button||i===held)return;
    const {top,bottom}=button.getBoundingClientRect();
    const line=innerHeight*(i===0?.55:PHONE_FORWARD_CUE);
    if(top<=line&&bottom>0){
      // The just-opened panel needs fresh scroll travel, not a fresh touch
      // event. iOS may keep the same gesture alive through the handoff.
      if(active>=0&&!forwardReady())return;
      pendingForward=i;
      // At normal scroll speed the reveal begins at the line, without
      // waiting for release. A fast swipe can still use the settled path.
      if(top>=innerHeight*.34){
        section.dataset.phoneForward='true';
        smoothForward(i,top,top);
      }
    }
  };
  const scroll=()=>{
    if(!mobile.matches){queue();return;}
    if(fold){if(fold.done)waitForQuiet();return;}
    if(!forwardPaint)forwardPaint=requestAnimationFrame(scanForward);
    waitForQuiet();
  };
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(mobile.matches){
        held=i;pendingForward=-1;nextForwardCue=-Infinity;forwardFloor=-Infinity;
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
    clearTimeout(timer);timer=0;zone=-1;held=-1;pendingForward=-1;override=false;touching=false;forwardFloor=-Infinity;nextForwardCue=-Infinity;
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
    addEventListener('resize',()=>{
      if(!mobile.matches)queue();
      else nextForwardCue=-Infinity; // The mobile browser chrome can resize the reading line.
    });
    addEventListener('touchstart',()=>{
      if(!mobile.matches)return;
      touching=true;pendingForward=-1;if(fold){fold.anchor=null;fold.newGesture=true;}clearTimeout(timer);timer=0;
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
