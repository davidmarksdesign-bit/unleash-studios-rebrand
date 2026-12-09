// The phone layout is committed once per handoff. Only the visible exit
// and the incoming panel are animated; neither animation owns layout.
export const PHONE_SETTLE_MS=125;
export const DESKTOP_FOLD_MS=450;
export const PHONE_FORWARD_CUE=.50;
export const PHONE_REVERSE_TAIL_CUE=.30, PHONE_REVERSE_CLOSE_CUE=.60;
export const PHONE_OPEN_MS=756, PHONE_CLOSE_MS=672;
export const PHONE_HANDOFF_LEAD_MS=150;
const OPEN_EASE='cubic-bezier(.40,0,.23,1)';
const CLOSE_EASE='cubic-bezier(.40,0,.34,1)';
const CONTROLLED_SCROLL_MS=145;

export function serviceInFocus(rows,y) {
  return rows.findIndex(({top,bottom})=>y>=top&&y<bottom);
}

export function phoneNextService(heads,active,height,direction,held=-1){
  if(direction>0){
    // A passed heading is never played back. During a quick pass, the
    // candidate can be later than the immediate neighbor.
    for(let i=heads.length-1;i>active;i--){
      const {top}=heads[i];
      const line=height*(i===0?.55:PHONE_FORWARD_CUE);
      if(i!==held&&top>=height*.24&&top<=line)return i;
    }
    return -1;
  }
  return -1;
}

export function phonePreviousService(bounds,active,height,held=-1){
  const limit=active<0?bounds.length:active;
  for(let i=limit-1;i>=0;i--){
    const {bottom}=bounds[i];
    if(i!==held&&bottom>=height*PHONE_REVERSE_TAIL_CUE&&bottom<=height*.76)return i;
  }
  return -1;
}

export function phoneFastScroll(delta,elapsed,height){
  const distance=Math.abs(delta)/height;
  return distance>=.22||(elapsed>0&&elapsed<=100&&distance/Math.max(elapsed,12)>.0021);
}

export function phoneExitBox(rect,headingTop,navBottom,height,movement=1){
  const above=movement>0;
  const top=Math.max(rect.top,navBottom,above?0:headingTop),
    bottom=Math.min(rect.bottom,above?headingTop:height,height);
  return bottom-top>=10?{top,left:rect.left,width:rect.width,height:bottom-top,offset:rect.top-top}:null;
}

export function mountServices(section,{motion,reduced=false,onLayoutChange=()=>{}}={}){
  if(!section)return;
  const mobile=matchMedia('(max-width: 650px)');
  const rows=[...section.querySelectorAll('.service-line')];
  const buttons=rows.map(row=>row.querySelector('button'));
  const notes=rows.map(row=>row.querySelector('.service-note'));
  const media=rows.map(row=>row.querySelector('.service-media'));
  const nav=typeof document!=='undefined'?document.querySelector('.mast'):null;
  let active=-1,zone=-1,paint=0,override=false,held=-1;
  let desktopFoldTimer=0,desktopFoldY=0;
  let timer=0,touching=false,sampleY=window.scrollY,sampleTime=-Infinity;
  let direction=0,travel=0,fast=false,slowSince=null,slowTravel=0,browseSettled=false,fold=null;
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
  const clearFold=()=>{
    if(!fold)return;
    const current=fold;fold=null;
    delete section.dataset.phoneFolding;
    current.exit?.remove();
    for(const animation of current.animations){
      animation.onfinish=null;
      animation.cancel();
    }
    current.revealWindow?.replaceWith(current.revealBody);
  };
  const quietTimer=()=>{
    clearTimeout(timer);timer=0;
    if(!touching&&!reduced&&!motion?.paused)timer=setTimeout(settlePhone,PHONE_SETTLE_MS);
  };
  const sampleReset=()=>{
    sampleY=window.scrollY;direction=0;travel=0;fast=false;slowSince=null;slowTravel=0;browseSettled=false;
  };
  const phoneSwap=(index,{measure,target,animate=false,movement=1}={})=>{
    clearTimeout(timer);timer=0;clearFold();
    const heading=buttons[index];
    const outgoing=notes[active];
    const exitRow=rows[index]??rows[active];
    const incoming=notes[index];
    const revealBody=incoming?.querySelector('.service-note-body');
    const canAnimate=animate&&typeof document!=='undefined';
    const canReveal=canAnimate&&!!revealBody?.animate;
    const read=measure??(heading?()=>heading.getBoundingClientRect().top:null);
    const before=target??read?.();
    // Capture only the old panel pixels that are still visible. This copy
    // is positioned relative to the new row, outside the normal layout.
    let exit=null,box=null,shutter=null,exitCopy=null;
    if(canAnimate&&outgoing?.cloneNode&&read&&exitRow){
      const rect=outgoing.getBoundingClientRect();
      box=phoneExitBox(rect,before,nav?.getBoundingClientRect().bottom??0,innerHeight,movement);
      if(box){
        exit=document.createElement('div');
        exit.className='service-fold-exit';
        exit.setAttribute('aria-hidden','true');
        exit.inert=true;
        const clone=outgoing.cloneNode(true);
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
        clone.setAttribute('aria-hidden','false');
        clone.classList.add('service-fold-exit-copy');
        clone.style.top=box.offset+'px';
        shutter=document.createElement('div');
        shutter.className='service-fold-shutter';
        shutter.append(clone);
        exit.append(shutter);
        exitCopy=clone;
      }
    }
    section.dataset.phoneForward=String(!!(canReveal||exit));
    setActive(index);
    if(read){
      const shift=read()-before;
      if(Math.abs(shift)>1)window.scrollTo({top:window.scrollY+shift,behavior:'instant'});
    }
    sampleReset();
    if(canReveal||exit){
      const state={exit,revealWindow:null,revealBody,animations:[]};
      const slide=(el,from,to,options)=>{
        const effect=el.animate([{transform:'translateY('+from+'px)'},{transform:'translateY('+to+'px)'}],
          {...options,fill:'both'});
        state.animations.push(effect);
        return effect;
      };
      fold=state;
      section.dataset.phoneFolding='true';
      let close=null,reveal=null;
      if(exit){
        const anchor=exitRow.getBoundingClientRect();
        const actual=read();
        Object.assign(exit.style,{top:(box.top+actual-before-anchor.top)+'px',
          left:(box.left-anchor.left)+'px',width:box.width+'px',height:box.height+'px'});
        exitRow.append(exit);
        const timing={duration:PHONE_CLOSE_MS,easing:CLOSE_EASE};
        // Close away from the next reveal: up for a lower heading,
        // down for an earlier one. Solid contents retain the same short glide.
        slide(exitCopy,0,movement*Math.max(0,box.height-12),timing);
        close=slide(shutter,0,-movement*box.height,timing);
        close.onfinish=()=>exit.remove();
      }
      if(canReveal){
        // The moving edge exposes the heading-side on descent and the
        // tail-side on return. Counter-translation keeps the content steady.
        const revealWindow=document.createElement('div');
        revealWindow.className='service-fold-reveal';
        incoming.insertBefore(revealWindow,revealBody);
        revealWindow.append(revealBody);
        state.revealWindow=revealWindow;
        const revealHeight=Math.max(1,Math.ceil(revealWindow.getBoundingClientRect().height));
        const timing={duration:PHONE_OPEN_MS,easing:OPEN_EASE,delay:exit?PHONE_HANDOFF_LEAD_MS:0};
        slide(revealBody,movement*Math.max(0,revealHeight-10),0,timing);
        reveal=slide(revealWindow,-movement*revealHeight,0,timing);
      }
      const start=document.timeline?.currentTime;
      if(Number.isFinite(start))for(const effect of state.animations)effect.startTime=start;
      const finalEffect=reveal??close;
      finalEffect.onfinish=()=>{
        if(fold!==state)return;
        clearFold();
        // Refresh the 3D scroll mapping after, not during, the visual handoff.
        // Refresh does not change which accordion panel is open.
        requestAnimationFrame(onLayoutChange);
        if(!touching&&travel>=8)quietTimer();
      };
    }else requestAnimationFrame(onLayoutChange);
  };
  const evaluatePhone=(movement,{initial=false}={})=>{
    if(!mobile.matches||reduced||motion?.paused||fold)return;
    if(held>=0){
      const rect=rows[held].getBoundingClientRect();
      if(rect.bottom<=0||rect.top>=innerHeight)held=-1;
    }
    const last=rows.at(-1);
    const lastBounds=last?.getBoundingClientRect();
    if(active>=0&&movement>0&&lastBounds?.bottom<=0){
      phoneSwap(-1,{measure:()=>last.getBoundingClientRect().bottom,target:lastBounds.bottom});
      return;
    }
    if(active>=0&&movement<0&&rows[0]?.getBoundingClientRect().top>=innerHeight){
      phoneSwap(-1);
      return;
    }
    if(!initial&&travel<8)return;
    if(fast)return;
    if(movement<0){
      const activeHeading=buttons[active];
      const activeTop=activeHeading?.getBoundingClientRect().top;
      if(activeHeading&&activeTop<innerHeight*PHONE_REVERSE_CLOSE_CUE)return;
      const bounds=rows.map(row=>row.getBoundingClientRect());
      const previous=phonePreviousService(bounds,active,innerHeight,held);
      if(previous>=0){
        // Unfold above the trailing edge. Preserve that edge in the same
        // screen position when the real panel height enters document flow.
        phoneSwap(previous,{animate:true,movement,
          measure:()=>rows[previous].getBoundingClientRect().bottom,target:bounds[previous].bottom});
      }else if(activeHeading){
        phoneSwap(-1,{animate:true,movement,
          measure:()=>activeHeading.getBoundingClientRect().top,target:activeTop});
      }
      return;
    }
    const heads=buttons.map(button=>button.getBoundingClientRect());
    const next=phoneNextService(heads,active,innerHeight,movement,held);
    if(next>=0)phoneSwap(next,{animate:true,movement});
  };
  function settlePhone(){
    timer=0;
    if(touching||reduced||motion?.paused||fold)return;
    // Rest after a flick is not a request to open a panel. Leave browse
    // mode latched; only subsequent controlled scroll travel can rearm it.
    if(fast){browseSettled=true;slowSince=null;slowTravel=0;}
    if(direction)evaluatePhone(direction);
    travel=0;
  }
  const clearDesktopFold=()=>{
    clearTimeout(desktopFoldTimer);desktopFoldTimer=0;
    delete section.dataset.desktopFolding;
  };
  const desktopSwap=index=>{
    if(index===active)return;
    clearDesktopFold();
    if(reduced||motion?.paused){
      setActive(index);
      requestAnimationFrame(onLayoutChange);
      return;
    }
    // Keep the midpoint trigger, but don't let the animating row sizes
    // retrigger it. Resume with real scroll travel after the fold settles.
    desktopFoldY=window.scrollY;
    section.dataset.desktopFolding='true';
    setActive(index);
    desktopFoldTimer=setTimeout(()=>{
      const moved=Math.abs(window.scrollY-desktopFoldY)>2;
      clearDesktopFold();
      requestAnimationFrame(()=>{
        onLayoutChange();
        if(moved&&!mobile.matches)queue();
      });
    },DESKTOP_FOLD_MS);
  };
  const sync=()=>{
    paint=0;
    if(mobile.matches||reduced||motion?.paused||desktopFoldTimer)return;
    const next=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
    if(next!==zone){zone=next;override=false;}
    if(!override)desktopSwap(zone);
  };
  const phoneSample=time=>{
    paint=0;
    if(!mobile.matches||reduced||motion?.paused)return;
    const y=window.scrollY,delta=y-sampleY;
    if(delta===0)return;
    const nextDirection=Math.sign(delta);
    if(nextDirection!==direction){travel=0;slowSince=null;slowTravel=0;}
    direction=nextDirection;travel+=Math.abs(delta);
    if(phoneFastScroll(delta,time-sampleTime,innerHeight)){
      fast=true;browseSettled=false;slowSince=null;slowTravel=0;
    }else if(fast&&(touching||browseSettled)){
      // Released-touch momentum cannot rearm the accordion, even as the
      // velocity tails off. A slow drag, or fresh input after rest, can.
      slowSince??=time;
      slowTravel+=Math.abs(delta);
      if(time-slowSince>=CONTROLLED_SCROLL_MS&&slowTravel>=Math.max(16,innerHeight*.025)){
        fast=false;browseSettled=false;slowSince=null;slowTravel=0;
      }
    }
    sampleY=y;sampleTime=time;
    evaluatePhone(direction);
    quietTimer();
  };
  const queue=()=>{if(!paint)paint=requestAnimationFrame(mobile.matches?phoneSample:sync);};
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      if(mobile.matches){
        held=i;
        phoneSwap(active===i?-1:i,{measure:()=>button.getBoundingClientRect().top});
        return;
      }
      if(!reduced)zone=serviceInFocus(rows.map(row=>row.getBoundingClientRect()),innerHeight*.57);
      override=true;
      desktopSwap(active===i?-1:i);
    });
  });
  section.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||active<0)return;
    if(mobile.matches){
      held=active;
      const button=buttons[active];
      phoneSwap(-1,{measure:()=>button.getBoundingClientRect().top});
    }else{override=true;desktopSwap(-1);}
  });
  const reset=()=>{
    clearTimeout(timer);timer=0;zone=-1;held=-1;override=false;touching=false;
    clearDesktopFold();clearFold();sampleReset();sampleTime=-Infinity;
    if(!reduced){
      if(mobile.matches)requestAnimationFrame(()=>evaluatePhone(1,{initial:true}));
      else queue();
    }
  };
  mobile.addEventListener('change',()=>{
    if(paint){cancelAnimationFrame(paint);paint=0;}
    setActive(-1);placeMedia();reset();
    requestAnimationFrame(onLayoutChange);
  });
  if(!reduced){
    addEventListener('scroll',queue,{passive:true});
    addEventListener('resize',()=>{if(!mobile.matches)queue();});
    addEventListener('touchstart',()=>{
      if(!mobile.matches)return;
      touching=true;slowSince=null;slowTravel=0;sampleTime=-Infinity;
      clearTimeout(timer);timer=0;
    },{passive:true});
    const release=event=>{
      if(!mobile.matches||event.touches.length)return;
      touching=false;quietTimer();
    };
    addEventListener('touchend',release,{passive:true});
    addEventListener('touchcancel',release,{passive:true});
    section.dataset.phoneStill=String(!!motion?.paused);
    motion?.subscribe(paused=>{
      section.dataset.phoneStill=String(paused);
      if(!paused)reset();
      else{clearTimeout(timer);timer=0;clearDesktopFold();clearFold();requestAnimationFrame(onLayoutChange);}
    });
    reset();
  }
}
