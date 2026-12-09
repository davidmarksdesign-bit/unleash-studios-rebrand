import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceInFocus,phoneNextService,forwardHeadingAnchor,phoneFoldAt,PHONE_CLOSE_MS,PHONE_OPEN_MS,mountServices} from '../src/services.mjs';
import {readFileSync} from 'node:fs';
test('service zones open and close in both scroll directions',()=>{
  const rows=[{top:100,bottom:214},{top:214,bottom:328},{top:328,bottom:442}];
  const points=[99,100,213,214,327,328,441,442];
  const expected=[-1,0,0,1,1,2,2,-1];
  assert.deepEqual(points.map(p=>serviceInFocus(rows,p)),expected);
  assert.deepEqual(points.reverse().map(p=>serviceInFocus(rows,p)),expected.reverse());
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


test('phone details give up their space on close and slide visually without animating layout',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  assert.match(css,/\.service-note\[aria-hidden="false"\]\{grid-template-rows:1fr\}/);
  assert.match(css,/grid-template-rows:0fr/);
  assert.match(css,/\.service-note\[data-phone-fold\]\{[\s\S]*?overflow:hidden/);
  assert.doesNotMatch(css,/transition:grid-template-rows|data-phone-flow/);
});

function phoneHarness({reduced=false,animated=false}={},check){
  const originals=new Map();
  const inject=(name,value)=>{originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});};
  const frames=[],listeners={},timers=new Map(),offsets=[],canceled=new Set();
  let now=0;
  let y=0,id=0,refreshes=0;
  inject('innerHeight',800);
  inject('matchMedia',()=>({matches:true,addEventListener(){}}));
  inject('addEventListener',(name,fn)=>listeners[name]=fn);
  inject('requestAnimationFrame',fn=>{frames.push({id:++id,fn});return id;});
  inject('cancelAnimationFrame',id=>canceled.add(id));
  inject('setTimeout',fn=>{timers.set(++id,fn);return id;});
  inject('clearTimeout',key=>timers.delete(key));
  inject('window',{get scrollY(){return y;},scrollTo({top}){
    offsets.push(top-y);y=top;listeners.scroll?.();
  }});
  const part=()=>({attrs:{},handlers:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;}});
  const rows=['strategy','design','development'].map((service,i)=>{
    const button=part(),note={...part(),style:{},dataset:{}};
    const height=row=>row.note.style.height?Number.parseFloat(row.note.style.height)
      :row.button.attrs['aria-expanded']==='true'?700:0;
    if(animated){
      note.querySelector=()=>({scrollHeight:700});
      note.getBoundingClientRect=()=>({height:height(rows[i])});
    }
    const getBoundingClientRect=()=>{
      const top=650+i*132-y+rows.slice(0,i).reduce((sum,row)=>sum+height(row),0);
      return {top,bottom:top+132+height(rows[i])};
    };
    button.getBoundingClientRect=()=>{const {top}=getBoundingClientRect();return {top,bottom:top+44};};
    return {dataset:{service},button,note,getBoundingClientRect,querySelector:s=>s==='button'?button:s==='.service-note'?note:null};
  });
  const section={...part(),dataset:{},querySelectorAll:()=>rows};
  const frame=(ms=16)=>{
    now+=ms;
    for(const entry of frames.splice(0))if(!canceled.has(entry.id))entry.fn(now);
  };
  const paint=()=>{if(animated){frame();return;}while(frames.length)frame();};
  const settle=()=>{for(const [id,fn] of [...timers]){if(timers.delete(id))fn();}paint();};
  const scroll=(n,quiet=true)=>{y=n;listeners.scroll?.();paint();if(quiet)settle();};
  try{
    mountServices(section,{reduced,onLayoutChange:()=>refreshes++});
    paint();
    check({section,rows,scroll,settle,frame,offsets,y:()=>y,timerCount:()=>timers.size,getRefreshes:()=>refreshes,
      touch:()=>listeners.touchstart?.(), release:()=>listeners.touchend?.({touches:[]}),
      tap:i=>{rows[i].button.handlers.click();paint();}});
  }finally{
    for(const [name,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
  }
}
test('phone accordion waits for the swipe and momentum, then collapses the old panel around the incoming heading',()=>{
  phoneHarness({},({section,rows,scroll,touch,release,settle,offsets,y,timerCount,getRefreshes})=>{
    scroll(210);assert.equal(section.dataset.active,'strategy');
    touch();scroll(1002,false);settle();
    assert.equal(section.dataset.active,'strategy');
    assert.equal(timerCount(),0);
    release();scroll(1020,false);
    assert.equal(section.dataset.active,'strategy');
    assert.equal(timerCount(),1);
    settle();
    assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(row=>row.button.attrs['aria-expanded']),['false','true','false']);
    assert.equal(rows[0].getBoundingClientRect().bottom-rows[0].getBoundingClientRect().top,132);
    assert.equal(rows[1].button.getBoundingClientRect().top,462);
    assert.deepEqual(offsets,[-700]);
    assert.equal(y(),320);
    settle();
    assert.equal(section.dataset.active,'design');
    assert.equal(getRefreshes(),2);
  });
});

test('reversing scroll reopens the prior service once without reversing the correction',()=>{
  phoneHarness({},({section,rows,scroll,settle,offsets})=>{
    scroll(210);scroll(1002);scroll(1134);
    assert.equal(section.dataset.active,'development');
    scroll(431);assert.equal(section.dataset.active,'development');
    scroll(416);assert.equal(section.dataset.active,'design');
    assert.equal(rows[1].button.getBoundingClientRect().top,366);
    scroll(298);assert.equal(section.dataset.active,'strategy');
    settle();assert.equal(section.dataset.active,'strategy');
    assert.deepEqual(offsets,[-700,-700]);
  });
});

test('returning from the footer reopens the last service; a fast swipe can pass the whole section',()=>{
  phoneHarness({},({section,scroll})=>{
    scroll(2400);assert.equal(section.dataset.active,undefined);
    scroll(530);assert.equal(section.dataset.active,'development');
  });
  const headings=[{top:-1100,bottom:-1056},{top:-850,bottom:-806},{top:-650,bottom:-606}];
  assert.equal(phoneNextService(headings,0,800,1),-1);
});

test('reduced motion is tap-only and still enforces one genuinely collapsed panel',()=>{
  phoneHarness({reduced:true},({section,rows,tap,scroll})=>{
    scroll(210);assert.equal(section.dataset.active,undefined);
    tap(0);tap(1);assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['true','false','true']);
  });
});

test('forward handoff catches Design and Development even if the swipe ends above the heading',()=>{
  phoneHarness({},({section,rows,scroll,touch,release,settle})=>{
    scroll(210);assert.equal(section.dataset.active,'strategy');
    touch();scroll(955,false); // Design reaches the earlier 66vh line.
    scroll(1535,false); // Momentum goes past the heading.
    release();settle();
    assert.equal(section.dataset.active,'design');
    assert.equal(rows[1].button.getBoundingClientRect().top,272);
    touch();scroll(1100,false);
    scroll(1655,false);
    release();settle();
    assert.equal(section.dataset.active,'development');
    assert.equal(rows[2].button.getBoundingClientRect().top,272);
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['true','true','false']);
  });
  assert.equal(forwardHeadingAnchor(488,800),488);
  assert.equal(forwardHeadingAnchor(92,800),272);
});

test('the height curves ease in and out, and the previous panel reaches zero first',()=>{
  assert.deepEqual(phoneFoldAt(0,700,700),{open:0,close:700});
  const before=phoneFoldAt(20,700,700),later=phoneFoldAt(40,700,700);
  assert.ok(before.open<later.open-before.open);
  const handoff=phoneFoldAt(PHONE_CLOSE_MS,700,700);
  assert.equal(handoff.close,0);
  assert.ok(handoff.open>600&&handoff.open<700);
  assert.deepEqual(phoneFoldAt(PHONE_OPEN_MS,700,700),{open:700,close:0});
});

test('the actual downward fold eases both heights while holding the incoming heading',()=>{
  phoneHarness({animated:true},({section,rows,scroll,frame,getRefreshes})=>{
    scroll(210);frame(PHONE_OPEN_MS);frame();
    assert.equal(section.dataset.active,'strategy');
    scroll(1002);
    assert.equal(rows[0].note.style.height,'700.00px');
    assert.equal(rows[1].note.style.height,'0.00px');
    frame(150);
    assert.ok(parseFloat(rows[0].note.style.height)<700);
    assert.ok(parseFloat(rows[1].note.style.height)>0);
    assert.ok(Math.abs(rows[1].button.getBoundingClientRect().top-480)<1.2);
    frame(400);frame();
    assert.equal(rows[0].note.style.height,'');
    assert.equal(rows[1].note.style.height,'');
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['true','false','true']);
    assert.ok(Math.abs(rows[1].button.getBoundingClientRect().top-480)<1.2);
    assert.equal(getRefreshes(),2);
  });
});

test('touching again freezes an in-progress fold until the next swipe settles',()=>{
  phoneHarness({animated:true},({rows,scroll,touch,release,settle,frame,offsets})=>{
    scroll(210);frame(PHONE_OPEN_MS);frame();
    scroll(1002);frame(100);
    const height=rows[0].note.style.height, count=offsets.length;
    touch();scroll(930,false);frame(500);
    assert.equal(rows[0].note.style.height,height);
    assert.equal(offsets.length,count);
    release();settle();frame(PHONE_OPEN_MS);
    assert.equal(rows[0].note.style.height,'');
  });
});
