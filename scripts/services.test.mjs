import test from 'node:test';
import assert from 'node:assert/strict';
import {desktopCue,DESKTOP_FOLD_MS,phoneNextService,phonePreviousService,phoneFastScroll,phoneExitBox,PHONE_CLOSE_MS,PHONE_OPEN_MS,PHONE_HANDOFF_LEAD_MS,mountServices,revealServiceCopy} from '../src/services.mjs';
import {readFileSync} from 'node:fs';
test('desktop heading and tail cues use different reading bands',()=>{
  const bounds=(...edges)=>edges.map(bottom=>({bottom}));
  const heads=(...edges)=>edges.map(top=>({top}));
  assert.deepEqual(desktopCue(heads(-100,416,610),bounds(322,600,780),0,800,1),{index:1,anchor:'head'});
  assert.equal(desktopCue(heads(-100,417,610),bounds(322,600,780),0,800,1),null);
  assert.equal(desktopCue(heads(-50,120,511),bounds(120,506,920),2,800,-1),null);
  assert.deepEqual(desktopCue(heads(-50,120,512),bounds(120,506,920),2,800,-1),{index:1,anchor:'tail'});
  assert.equal(desktopCue(heads(-250,15,190),bounds(15,190,287),-1,800,-1),null);
  assert.deepEqual(desktopCue(heads(-250,15,190),bounds(15,190,288),-1,800,-1),{index:2,anchor:'tail'});
  assert.deepEqual(desktopCue(heads(-950,-820,-740),bounds(-820,-740,55),2,800,1,-1,65),{index:-1,anchor:'end'});
  assert.equal(desktopCue(heads(-800,-620,-400),bounds(-620,-410,226),2,800,1,-1,65),null);
  assert.deepEqual(desktopCue(heads(-800,-620,-400),bounds(-620,-410,226),2,800,1,-1,65,true),{index:-1,anchor:'end'});
});
test('all three disclosures have matching notes and media above the iMac',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  for(const service of ['strategy','design','development']){
    assert.match(html,new RegExp('aria-expanded="false" aria-controls="service-'+service+'"'));
    assert.match(html,new RegExp('id="service-'+service+'" aria-hidden="true"'));
    assert.match(html,new RegExp('data-service-image="'+service+'"'));
  }
  assert.match(css,/\.services\{position:relative;z-index:4/);
  assert.match(css,/\.model-track\{position:absolute;inset:0;z-index:2/);
});

test('each service offers a package and an individual-service list in its reveal',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/Book a sprint or choose individual services\./);
  const offers=[...html.matchAll(/<div class="service-note" id="service-(\w+)" aria-hidden="true">([\s\S]*?)<\/div>/g)];
  assert.deepEqual(offers.map(offer=>offer[1]),['strategy','design','development']);
  for(const [,id,details] of offers){
    assert.match(details,/<p class="service-package">[^<]+<\/p>/,id);
    assert.match(details,/<p class="service-description">[^<]+<\/p>/,id);
    assert.match(details,/<p class="service-sprint">[^<]+<\/p>\s*<p class="service-package">/,id);
    assert.match(details,/<ul class="service-individual-list"/,id);
    assert.equal([...details.matchAll(/<li>/g)].length,{strategy:8,design:9,development:10}[id]);
  }
});

test('package scopes visibly stack from strategy through the full build',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const scopes=[...html.matchAll(/<p class="service-includes"><span>Includes<\/span> <strong>([^<]+)<\/strong>/g)].map(([,scope])=>scope);
  assert.deepEqual(scopes,['Strategy + Design','Strategy + Design + Development']);
  const strategyNote=html.split('id="service-strategy" aria-hidden="true">')[1].split('</div>')[0];
  assert.doesNotMatch(strategyNote,/service-includes/);
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  assert.match(css,/\.service-line:not\(:last-child\)\{min-height:calc\(var\(--service-row-min\) \+ 3rem\)/);
  assert.match(html,/<p class="service-package">Zero to One<\/p>/);
  assert.match(html,/<li>Website build from supplied designs<\/li>/);
});

test('each service has a separate Clay deliverable at body size',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const claims=[...html.matchAll(/<p class="service-deliverable"><span>You get<\/span> ([^<]+)<\/p>/g)].map(([,s])=>s);
  assert.equal(claims.length,3);
  assert.match(claims[0],/prioritized plan.*whether to rebuild/);
  assert.match(claims[1],/Conversion-focused UX, responsive page designs, and a clickable prototype ready for development/);
  assert.match(claims[2],/live, tested website/);
  assert.match(css,/\.service-note \.service-deliverable\{[^}]*color:var\(--clay\)[^}]*font-size:inherit/);
});

test('approved sprint names and proposed timelines are stated together',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const pairs=[...html.matchAll(/<p class="service-sprint">([^<]+)<\/p>\s*<p class="service-package">([^<]+)<\/p>/g)].map(([,a,b])=>[a,b]);
  assert.deepEqual(pairs,[['Strategy Sprint · 1 week','Digital Triage'],['Design Sprint · 2–3 weeks','Brand to Prototype'],['Full Website Sprint · 4–6 weeks','Zero to One']]);
});

test('each photo is anchored in its own service row without adding scroll height',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const rows=html.split('<div class="service-line" data-service="').slice(1);
  assert.equal(rows.length,3);
  for(const row of rows){
    const service=row.split('"')[0];
    assert.match(row,new RegExp('class="service-copy"[\\s\\S]*?data-service-image="'+service+'"'));
    assert.equal([...row.matchAll(/data-service-image=/g)].length,1);
  }
  assert.match(css,/\.service-media\{[^}]*height:0;grid-column:2;grid-row:1;align-self:center/);
});

test('all service headings use the nav’s synchronized Clay sweep',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  assert.deepEqual([...html.matchAll(/<span class="service-label">([^<]+)<\/span>/g)].map(([,s])=>s),['Strategy','Design','Development']);
  assert.match(css,/\.service-line button \.service-label\{[\s\S]*?background-position:100% 0,100% 100%/);
  assert.match(css,/button:hover \.service-label\{background-position:0 0,0 100%/);
  assert.match(css,/\.service-label\{transition:background-position \.32s cubic-bezier\(\.25,\.65,\.35,1\)/);
});



test('phone styles keep tighter closed rows and no layout-filling spacer',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  assert.match(css,/margin-bottom:calc\(10px \+ 1rem\)/);
  assert.match(css,/grid-template-rows:0fr/);
  assert.match(css,/\.service-fold-exit\{position:absolute/);
  assert.doesNotMatch(css.split('/* Desktop keeps')[0],/service-fold-balance|transition:grid-template-rows/);
});

test('fast scroll is measured by viewport travel and normal reading drags are not fast',()=>{
  assert.equal(phoneFastScroll(5,16,800),false);
  assert.equal(phoneFastScroll(45,16,800),true);
  assert.equal(phoneFastScroll(185,500,800),true);
  assert.equal(phoneFastScroll(20,60,400),false);
});

test('only headings still in the reading band are eligible after a flick',()=>{
  const h=(...positions)=>positions.map(top=>({top,bottom:top+44}));
  assert.equal(phoneNextService(h(-350,178,400),0,800,1),2);
  assert.equal(phoneNextService(h(-350,-100,95),0,800,1),-1);
  assert.equal(phoneNextService(h(-200,398,540),0,800,1),1);
  assert.equal(phoneNextService(h(-200,398,540),0,800,1,1),-1);
  assert.equal(phoneNextService(h(-300,208,430),-1,800,1),1);
});

test('exit animation captures only visible panel, excluding the sticky nav',()=>{
  assert.deepEqual(phoneExitBox({top:-280,bottom:350,width:350,left:20},400,72,800),
    {top:72,left:20,width:350,height:278,offset:-352});
  assert.equal(phoneExitBox({top:-400,bottom:40,width:350,left:20},400,72,800),null);
});

function phoneHarness({reduced=false,desktop=false}={},check){
  const old=new Map();
  const stub=(key,value)=>{old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});};
  const frames=[],timers=new Map(),events={},animations=[],offsets=[],layers=[];
  let y=0,now=0,id=0;
  stub('innerHeight',800);
  stub('matchMedia',()=>({matches:!desktop,addEventListener(){}}));
  stub('addEventListener',(kind,fn)=>events[kind]=fn);
  stub('requestAnimationFrame',fn=>{frames.push(fn);return ++id;});
  stub('setTimeout',fn=>{timers.set(++id,fn);return id;});
  stub('clearTimeout',key=>timers.delete(key));
  stub('window',{get scrollY(){return y;},scrollTo({top}){offsets.push(top-y);y=top;events.scroll?.();}});
  const elem=()=>({attrs:{},handlers:{},style:{},classList:{add(){}},
    setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},
    addEventListener(k,v){this.handlers[k]=v;},append(){},querySelectorAll:()=>[]});
  const animate=(frames,options)=>{
    const effect={frames,options,startTime:now,cancel(){this.done=true;}};
    animations.push(effect);return effect;
  };
  stub('document',{querySelector:()=>({getBoundingClientRect:()=>({bottom:65})}),
    timeline:{get currentTime(){return now;}},createElement(){return {
      ...elem(),animate,getBoundingClientRect:()=>({height:700}),
      replaceWith(body){this.parentStub.body=body;this.parentStub.mask=null;},
      remove(){const i=layers.indexOf(this);if(i>=0)layers.splice(i,1);}
    };}});
  const height=i=>rows[i].button.attrs['aria-expanded']==='true'?700:0;
  const rows=['strategy','design','development'].map((service,i)=>{
    const button=elem(),body={...elem(),animate};
    const note={...elem(),body,mask:null,cloneNode:()=>({...elem(),animate}),
      querySelector:selector=>selector==='.service-note-body'?body:null,
      insertBefore(mask){this.mask=mask;mask.parentStub=this;}
    };
    const getBoundingClientRect=()=>{
      const top=650+i*132-y+rows.slice(0,i).reduce((sum,_,j)=>sum+height(j),0);
      return {top,bottom:top+132+height(i),height:132+height(i),width:350,left:20};
    };
    button.getBoundingClientRect=()=>{const {top}=getBoundingClientRect();return {top,bottom:top+44};};
    note.getBoundingClientRect=()=>{const {top}=getBoundingClientRect();return {top:top+70,bottom:top+70+height(i),width:350,left:20};};
    return {dataset:{service},button,note,getBoundingClientRect,append(el){layers.push(el);},
      querySelector:s=>s==='button'?button:s==='.service-note'?note:null};
  });
  const section={...elem(),dataset:{},querySelectorAll:()=>rows};
  const frame=(ms=40)=>{
    now+=ms;
    for(const effect of animations)if(!effect.done&&now>=effect.startTime+(effect.options.delay??0)+effect.options.duration){
      effect.done=true;effect.onfinish?.();
    }
    for(const fn of frames.splice(0))fn(now);
  };
  const scroll=(next,ms=40)=>{y=next;events.scroll?.();frame(ms);};
  const drag=next=>{
    while(Math.abs(next-y)>34){
      const before=y;
      scroll(y+Math.sign(next-y)*34);
      if(y!==before+Math.sign(next-before)*34)return;
    }
    if(next!==y)scroll(next);
  };
  const settle=()=>{for(const [key,fn] of [...timers])if(timers.delete(key))fn();frame();};
  try{
    mountServices(section,{reduced});frame();
    check({section,rows,scroll,frame,drag,settle,offsets,layers,animations,y:()=>y,
      touch:()=>events.touchstart?.(),release:()=>events.touchend?.({touches:[]}),
      tap:i=>rows[i].button.handlers.click()});
  }finally{
    for(const [key,value] of old)if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];
  }
}

test('the opaque close leads the opening with no spacer or late correction',()=>{
  phoneHarness({},({section,rows,drag,frame,offsets,layers,animations,touch,y})=>{
    touch();drag(210);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'strategy');
    assert.ok(animations.slice(-2).every(effect=>effect.options.delay===0));
    assert.equal(rows[0].note.mask,null);
    drag(1082);
    assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(({button})=>button.attrs['aria-expanded']),['false','true','false']);
    assert.deepEqual(offsets,[-700]);
    assert.equal(rows[1].button.getBoundingClientRect().top,400);
    assert.equal(layers.length,1);
    const [exitCopy,exit,body,reveal]=animations.slice(-4);
    assert.equal(exit.startTime,reveal.startTime);
    assert.equal(exit.options.delay,undefined);
    assert.equal(reveal.options.delay,150);
    assert.equal(body.options.delay,150);
    assert.equal(reveal.options.fill,'both');
    assert.equal(exit.options.duration,PHONE_CLOSE_MS);
    assert.equal(reveal.options.duration,PHONE_OPEN_MS);
    assert.ok(PHONE_HANDOFF_LEAD_MS<PHONE_CLOSE_MS);
    assert.ok([exitCopy,exit,body,reveal].flatMap(effect=>effect.frames).every(keyframe=>
      Object.keys(keyframe).length===1&&typeof keyframe.transform==='string'));
    assert.equal(reveal.frames[0].transform,'translateY(-700px)');
    assert.equal(body.frames[0].transform,'translateY(690px)');
    frame(PHONE_CLOSE_MS);
    assert.equal(layers.length,0);
    assert.ok(rows[1].note.mask);
    frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(rows[1].note.mask,null);
    assert.equal(y(),382);
    assert.deepEqual(offsets,[-700]);
    drag(1214);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[2].button.getBoundingClientRect().top,400);
    assert.deepEqual(offsets,[-700,-700]);
  });
});

test('a fast consecutive swipe can pass all three headings and reach the footer with no pullback',()=>{
  phoneHarness({},({section,scroll,touch,settle,release,offsets,animations})=>{
    touch();scroll(250,20);scroll(535,20);scroll(900,20);scroll(1200,20);
    release();settle();
    assert.equal(section.dataset.active,undefined);
    assert.deepEqual(offsets,[]);
    assert.equal(animations.length,0);
  });
});

test('flicking to Development and stopping with it in view never opens it',()=>{
  phoneHarness({},({section,scroll,touch,settle,release,frame,rows,offsets,tap})=>{
    touch();scroll(500,20);release();
    // Slow release momentum also must not rearm anything.
    for(let i=1;i<=9;i++)scroll(500+i*4,28);
    assert.equal(rows[2].button.getBoundingClientRect().top,378);
    settle();frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,undefined);
    assert.deepEqual(offsets,[]);
    tap(2);
    assert.equal(section.dataset.active,'development');
  });
});

test('after stopping on a heading, deliberate scroll can rearm the same heading',()=>{
  phoneHarness({},({section,scroll,touch,settle,release,frame})=>{
    touch();scroll(524,20);release();settle();
    assert.equal(section.dataset.active,undefined);
    touch();
    for(let i=1;i<=7;i++)scroll(524+i*4,28);
    frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'development');
  });
});

test('after a flick a controlled drag can reveal a heading without lifting the finger',()=>{
  phoneHarness({},({section,scroll,touch,frame})=>{
    touch();scroll(240,16);
    assert.equal(section.dataset.active,undefined);
    for(let i=1;i<=7;i++)scroll(240+i*4,28);
    frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'strategy');
  });
});

test('momentum after Development begins never pulls the visitor back to its intro',()=>{
  phoneHarness({},({section,scroll,drag,release,touch,frame,settle,offsets,y})=>{
    touch();drag(210);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    drag(1082);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    drag(1214);
    assert.equal(section.dataset.active,'development');
    const previous=offsets.length;
    scroll(2800,20);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);release();settle();
    assert.equal(section.dataset.active,'none');
    assert.ok(y()>1600);
    assert.deepEqual(offsets.slice(previous),[-700]);
  });
});

test('reverse scroll and reduced-motion manual controls still open only one offer',()=>{
  phoneHarness({},({section,scroll,drag,frame,settle})=>{
    drag(210);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);drag(1082);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    drag(302);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'strategy');
  });
  phoneHarness({reduced:true},({section,rows,tap,scroll})=>{
    scroll(210);assert.equal(section.dataset.active,undefined);
    tap(0);tap(1);assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['true','false','true']);
  });
});

test('preview opens from the hero and larger text is the mobile default',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(app,/modes.has\('preview'\)&&!location.hash/);
  assert.match(html,/<head>[\s\S]*?history.scrollRestoration='manual'[\s\S]*?pageshow[\s\S]*?<\/head>/);
  const type=css.split('/* Larger type for the phone')[1];
  assert.match(type,/@media\(max-width:650px\)/);
  assert.ok(type.includes('.service-individual-list{font-size:16px;line-height:1.5}'));
  assert.ok(type.includes('.service-sprint{font-size:12px}'));
  assert.doesNotMatch(css,/data-services-type/);
});

test('Services fold preserves the existing WebGL buffer and skips touch-only hover measurements',()=>{
  const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  assert.match(app,/if\(holdRenderBuffer\(\{folding,force,currentRatio:renderDpr\}\)\)return;[\s\S]*?setDrawingBufferSize/);
  assert.match(app,/if\(pointer&&finePointer.matches\)updateHeroBounds\(\)/);
  const services=readFileSync(new URL('../src/services.mjs',import.meta.url),'utf8');
  assert.match(services,/finalEffect.onfinish=\(\)=>\{[\s\S]*?clearFold\(\{keepCopy:true\}\);[\s\S]*?requestAnimationFrame\(onLayoutChange\)/);
});

test('interruption removes the current mask before a manual switch',()=>{
  phoneHarness({},({section,rows,drag,frame,offsets,layers,touch,tap})=>{
    touch();drag(210);frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    drag(1082);frame(60);
    assert.ok(rows[1].note.mask);
    assert.equal(layers.length,1);
    tap(2);
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[1].note.mask,null);
    assert.equal(layers.length,0);
    const shifts=offsets.length;
    frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(offsets.length,shifts);
  });
});


test('reverse entry reads from the anchored tail and keeps the offer open through its heading',()=>{
  phoneHarness({},({section,rows,drag,scroll,settle,release,frame,touch,layers,offsets,animations,y})=>{
    touch();scroll(1250,16);release();settle();
    const finish=()=>frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    touch();drag(807);
    assert.equal(section.dataset.active,undefined);
    drag(806);
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[2].getBoundingClientRect().bottom,240);
    assert.ok(rows[2].button.getBoundingClientRect().top<0);
    const [entryBody,entryMask]=animations.slice(-2);
    assert.equal(entryMask.options.delay,0);
    assert.equal(entryMask.frames[0].transform,'translateY(700px)');
    assert.equal(entryBody.frames[0].transform,'translateY(-690px)');
    finish();
    assert.equal(y(),1506);
    drag(435);
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[2].button.getBoundingClientRect().top,479);
    drag(434);
    assert.equal(section.dataset.active,'design');
    assert.equal(rows[1].getBoundingClientRect().bottom,480);
    assert.ok(rows[1].button.getBoundingClientRect().top<0);
    assert.equal(layers.length,1);
    const [outBody,outMask,inBody,inMask]=animations.slice(-4);
    assert.equal(outMask.options.delay,undefined);
    assert.equal(outMask.options.duration,672);
    assert.equal(inMask.options.duration,756);
    assert.equal(inMask.options.delay,150);
    assert.equal(inBody.options.delay,150);
    assert.ok(parseFloat(outMask.frames[1].transform.slice(11))>0);
    assert.ok(parseFloat(outBody.frames[1].transform.slice(11))<0);
    finish();
    assert.equal(layers.length,0);
    assert.deepEqual(offsets,[700,700]);
    drag(302);finish();
    assert.equal(section.dataset.active,'strategy');
    assert.equal(rows[0].getBoundingClientRect().bottom,480);
    assert.deepEqual(rows.map(row=>row.button.attrs['aria-expanded']),['true','false','false']);
    drag(171);
    assert.equal(section.dataset.active,'strategy');
    drag(170);
    assert.equal(section.dataset.active,'none');
    assert.equal(rows[0].button.getBoundingClientRect().top,480);
    assert.equal(layers.length,1);
    frame(PHONE_CLOSE_MS);
    assert.equal(layers.length,0);
    assert.deepEqual(offsets,[700,700,700]);
  });
});

test('reverse entry is selected by the row bottom and skips rows outside the reading band',()=>{
  const rows=(...edges)=>edges.map(bottom=>({bottom}));
  assert.equal(phonePreviousService(rows(-24,108,240),-1,800),2);
  assert.equal(phonePreviousService(rows(-24,108,239),-1,800),-1);
  assert.equal(phonePreviousService(rows(428,560,692),2,800),1);
  assert.equal(phonePreviousService(rows(245,375,495),0,800),-1);
});

test('upward exit is cropped below the incoming heading and inside the viewport',()=>{
  assert.deepEqual(phoneExitBox({top:570,bottom:1200,width:350,left:20},400,65,800,-1),
    {top:570,left:20,width:350,height:230,offset:0});
  assert.equal(phoneExitBox({top:810,bottom:1230,width:350,left:20},400,65,800,-1),null);
});

test('fast upward flick keeps the headings closed until deliberate scrolling resumes',()=>{
  phoneHarness({},({section,scroll,touch,release,settle,frame,rows,offsets})=>{
    touch();scroll(1250,16);release();settle();
    touch();scroll(830,16);release();settle();
    assert.equal(rows[2].getBoundingClientRect().bottom,216);
    assert.equal(section.dataset.active,undefined);
    touch();for(let i=1;i<=7;i++)scroll(830-i*4,28);
    frame(PHONE_OPEN_MS+PHONE_HANDOFF_LEAD_MS);
    assert.equal(section.dataset.active,'development');
    assert.deepEqual(offsets,[700]);
  });
});

test('closed desktop rows give up copy height while the image column and phone rules remain',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const desk=css.slice(css.lastIndexOf('/* Desktop keeps'));
  assert.match(desk,/@media\(min-width:651px\)/);
  assert.match(desk,/\.service-line,\.service-line:not\(:last-child\)\{min-height:0\}/);
  assert.match(desk,/display:grid;grid-template-rows:0fr/);
  assert.match(desk,/aria-hidden="false"\]\{grid-template-rows:1fr\}/);
  assert.doesNotMatch(desk,/transition:grid-template-rows/);
  assert.match(desk,/prefers-reduced-motion:no-preference/);
  assert.equal(DESKTOP_FOLD_MS,450);
});

test('desktop holds both forward headings and reverse tails through layout commits',()=>{
  phoneHarness({desktop:true},({section,rows,scroll,frame,offsets,animations,y})=>{
    scroll(234);frame(600);
    assert.equal(section.dataset.active,'strategy');
    scroll(1066);
    assert.equal(section.dataset.active,'design');
    assert.equal(rows[1].button.getBoundingClientRect().top,416);
    assert.deepEqual(offsets,[-700]);
    assert.equal(animations.at(-1).options.duration,450);
    frame(600);
    assert.equal(rows[1].button.getBoundingClientRect().top,416);
    scroll(1198);frame(600);
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[2].button.getBoundingClientRect().top,416);
    scroll(402);frame(600);
    assert.equal(section.dataset.active,'design');
    assert.equal(rows[1].getBoundingClientRect().bottom,512);
    assert.ok(rows[1].button.getBoundingClientRect().top<0);
    assert.equal(animations.at(-1).frames[0].transform,'translateY(700px)');
    assert.deepEqual(offsets,[-700,-700,700]);
    const after=y();frame(600);
    assert.equal(y(),after);
    assert.deepEqual(rows.map(row=>row.button.attrs['aria-expanded']),['false','true','false']);
  });
});

test('desktop type distinguishes the package copy from the optional list without spacing closed rows',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const type=css.split('/* Desktop Services typography')[1].split('/* Desktop copy')[0];
  assert.match(type,/@media\(min-width:651px\)/);
  assert.match(type,/service-description\{font-size:1\.0625rem;line-height:1\.55/);
  assert.match(type,/service-individual-list\{font-size:1rem;font-weight:400;line-height:1\.6/);
  assert.match(type,/service-note-body::after\{content:"";display:block;height:clamp\(1\.5rem,4vh,2\.5rem\)/);
  assert.match(type,/clamp\(3rem,4\.3vw,3\.75rem\)/);
  assert.doesNotMatch(type,/max-width:650px|min-height|grid-template-rows|\.service-line\s*\{/);
});

test('desktop copy can span 34rem and optional lists fit their actual column width',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const layout=css.split('/* Desktop copy')[1];
  assert.match(layout,/@media\(min-width:651px\)/);
  assert.match(layout,/max-width:min\(100%,34rem\)/);
  assert.match(layout,/grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,14rem\),1fr\)\)/);
  assert.match(layout,/text-wrap:balance/);
  assert.match(layout,/padding-inline-start:1\.5rem/);
  assert.doesNotMatch(layout,/nowrap|font-size|@media\(max-width/);
});

test('GSAP copy beats are start 150ms farther apart without extending the panel fold',()=>{
  for(const phone of [false,true])for(const movement of [1,-1]){
    const calls=[],handlers={};
    let reverted=0,delay;
    const gsap={timeline(opts){delay=opts.delay;return {
      fromTo:(elements,from,to,at)=>calls.push({elements,from,to,at}),
      eventCallback:(event,fn)=>handlers[event]=fn,
      revert:()=>reverted++
    };}};
    const body={querySelectorAll:s=>[s]};
    const lead=phone?150:90;
    const restore=revealServiceCopy(gsap,body,{movement,lead,phone});
    const labels=calls.map(x=>x.elements[0]);
    assert.deepEqual(movement>0?labels:labels.reverse(),[
      '.service-sprint,.service-package,.service-includes,.service-description',
      '.service-deliverable','.service-individual,.service-individual-list'
    ]);
    const gap=phone ? .255 : .225;
    assert.deepEqual(calls.map(x=>x.at),[0,gap,2*gap]);
    assert.equal(delay,lead/1000);
    assert.ok(calls.at(-1).at+calls.at(-1).to.duration>(phone?PHONE_OPEN_MS:DESKTOP_FOLD_MS)/1000);
    assert.ok(calls.every(x=>x.from.y===movement*10&&x.to.y===0&&x.to.immediateRender));
    handlers.onComplete();
    restore();
    assert.equal(reverted,1);
  }
  assert.equal(revealServiceCopy(null,{}),null);
});

test('production passes the existing GSAP instance into Services',()=>{
  const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  assert.match(app,/mountServices\(services,\{\s*motion,gsap,reduced:/);
});

test('mobile Featured Work keeps three direct project links in normal document flow',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8').split('id="featured-work"')[1].split('</section>')[0];
  const css=readFileSync(new URL('../public/featured-work.css',import.meta.url),'utf8');
  assert.deepEqual([...html.matchAll(/class="work-project-link" href="([^"]+)"/g)].map(([,url])=>url),[
    'https://careerclarity.work/','https://elcano.work/','https://franklins-redesign.vercel.app/'
  ]);
  assert.equal([...html.matchAll(/data-work-visual/g)].length,3);
  assert.doesNotMatch(html,/aria-expanded|aria-hidden="false" inert|<button/);
  assert.match(css,/\.featured-work\{display:none\}\s+@media\(max-width:650px\)\{/);
  assert.match(css,/\.work-frame\{position:relative;aspect-ratio:2\.15/);
  assert.match(css,/\.work-visual\{position:absolute;inset:0/);
});

test('project growth targets only the visual and pause restores the still state',async()=>{
  const {mountFeaturedWork}=await import('../src/featured-work.mjs');
  const visuals=[1,2,3].map(i=>({id:i,parentElement:{id:'fixed '+i}}));
  const section={querySelectorAll:()=>visuals};
  let listener,cleanup,unsubscribed=false;
  const calls=[],reverted=[];
  const gsap={matchMedia:()=>({
    add(q,fn){assert.equal(q,'(max-width: 650px)');cleanup=fn()},
    revert(){cleanup()}
  }),fromTo(el,from,to){calls.push({el,from,to});const index=calls.length;return {revert:()=>reverted.push(index)}}};
  const motion={paused:false,subscribe(fn){listener=fn;return()=>{unsubscribed=true}}};
  const release=mountFeaturedWork(section,{gsap,motion});
  assert.deepEqual(calls.map(c=>c.from.scale),[.88,.76,.76]);
  assert.ok(calls.every(({el,to})=>to.scale===1&&to.scrollTrigger.trigger===el.parentElement));
  assert.ok(calls.every(({to})=>!('height' in to)&&!('y' in to)));
  listener(true);assert.deepEqual(reverted,[1,2,3]);
  listener(false);assert.equal(calls.length,6);
  release();assert.deepEqual(reverted,[1,2,3,4,5,6]);assert.ok(unsubscribed);
  assert.equal(mountFeaturedWork(section,{gsap,motion,reduced:true}),undefined);
  assert.equal(calls.length,6);
});
