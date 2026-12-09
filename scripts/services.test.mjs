import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceInFocus,mountServices} from '../src/services.mjs';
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

test('phone disclosures keep their single-column reading layout',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const js=readFileSync(new URL('../src/services.mjs',import.meta.url),'utf8');
  assert.match(js,/mobile=matchMedia\('\(max-width: 650px\)'\)/);
  assert.match(js,/if\(reduced\|\|motion\?\.paused\)return/);
  assert.match(css,/html\{overflow-anchor:none\}/);
  assert.match(css,/\.service-note,\.service-note\[aria-hidden="false"\]\{[\s\S]*?grid-template-rows:0fr/);
  assert.match(css,/\.service-note\[aria-hidden="false"\]\{grid-template-rows:1fr\}/);
  assert.match(css,/transition:grid-template-rows \.36s/);
  assert.match(css,/\.service-line,\.service-line:not\(:last-child\)\{\s*display:flex;flex-direction:column/);
  assert.match(css,/\.service-media\{display:none;height:auto;width:100%/);
  assert.match(js,/body.insertBefore\(media\[i\],body.querySelector\('\.service-individual'\)\)/);
  assert.match(css,/\.service-line:has\(button\[aria-expanded="true"\]\) \.service-media figure\{\s*opacity:1;visibility:visible/);
});

function phoneHarness({reduced=false}={},check){
  const originals=new Map();
  const inject=(name,value)=>{originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});};
  const tasks=[], handlers={}, offsets=[];
  let scrollY=0,reflows=0;
  inject('innerHeight',800);
  inject('matchMedia',()=>({matches:true,addEventListener(){}}));
  inject('addEventListener',(name,fn)=>handlers[name]=fn);
  inject('requestAnimationFrame',fn=>tasks.push(fn));
  inject('window',{get scrollY(){return scrollY;},scrollTo({top}){offsets.push(top-scrollY);scrollY=top;handlers.scroll?.();}});
  const part=attrs=>({attrs:{...attrs},handlers:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;}});
  const rows=['strategy','design','development'].map((service,i)=>{
    const button=part({'aria-expanded':'false'}), note=part({'aria-hidden':'true'});
    const getBoundingClientRect=()=>{
      const top=650+i*132-scrollY+rows.slice(0,i).reduce((n,r)=>n+(r.button.attrs['aria-expanded']==='true'?700:0),0);
      return {top,bottom:top+132+(button.attrs['aria-expanded']==='true'?700:0)};
    };
    button.getBoundingClientRect=()=>{const {top}=getBoundingClientRect();return {top,bottom:top+44};};
    return {dataset:{service},button,note,getBoundingClientRect,querySelector:s=>s==='button'?button:s==='.service-note'?note:null};
  });
  const section={...part({}),dataset:{active:'none'},querySelectorAll:()=>rows};
  const run=()=>{while(tasks.length)tasks.shift()();};
  const scroll=y=>{scrollY=y;handlers.scroll?.();run();};
  try{
    mountServices(section,{reduced,onLayoutChange:()=>reflows++});
    run();
    check({rows,scroll,offsets,opened:()=>rows.filter(r=>r.button.attrs['aria-expanded']==='true').map(r=>r.dataset.service),getReflows:()=>reflows,tap:i=>{rows[i].button.handlers.click();run();}});
  }finally{
    for(const [name,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
  }
}

test('phone scroll swaps offers at 55vh and 60vh without moving the incoming heading',()=>{
  phoneHarness({},({rows,opened,scroll,offsets,getReflows})=>{
    scroll(209);assert.deepEqual(opened(),[]);
    scroll(210);assert.deepEqual(opened(),['strategy']);
    scroll(1001);assert.deepEqual(opened(),['strategy']);
    scroll(1002);assert.equal(rows[1].getBoundingClientRect().top,480);
    assert.deepEqual(opened(),['design']);
    assert.deepEqual(rows.map(r=>r.note.attrs['aria-hidden']),['true','false','true']);
    assert.deepEqual(offsets,[-700]);
    // Continue downward after anchoring: Strategy must not reopen.
    scroll(303);assert.deepEqual(opened(),['design']);
    scroll(1133);assert.deepEqual(opened(),['design']);
    scroll(1134);assert.equal(rows[2].getBoundingClientRect().top,480);
    assert.deepEqual(opened(),['development']);
    assert.deepEqual(offsets,[-700,-700]);
    assert.equal(getReflows(),3);
    scroll(1746);assert.deepEqual(opened(),[]);
    assert.deepEqual(offsets,[-700,-700,-700]);
  });
});

test('mobile tap overrides auto-open until the row leaves view',()=>{
  phoneHarness({},({opened,scroll,tap})=>{
    scroll(210);assert.deepEqual(opened(),['strategy']);
    tap(0);assert.deepEqual(opened(),[]);
    scroll(240);assert.deepEqual(opened(),[]);
    scroll(790);assert.deepEqual(opened(),['design']);
    scroll(170);assert.deepEqual(opened(),['strategy']);
    scroll(-220);assert.deepEqual(opened(),[]);
    scroll(210);assert.deepEqual(opened(),['strategy']);
  });
});

test('tapping the next service closes the previous one and keeps the tapped heading still',()=>{
  phoneHarness({},({opened,rows,scroll,tap,offsets})=>{
    scroll(210);scroll(1001);
    tap(1);
    assert.deepEqual(opened(),['design']);
    assert.deepEqual(offsets,[-700]);
    assert.equal(rows[1].getBoundingClientRect().top,481);
  });
});

test('reduced motion leaves phone services tap-only',()=>{
  phoneHarness({reduced:true},({opened,scroll,tap})=>{
    scroll(210);assert.deepEqual(opened(),[]);
    tap(1);assert.deepEqual(opened(),['design']);
    scroll(1800);assert.deepEqual(opened(),['design']);
  });
});

test('fast mobile scroll catches an incoming heading instead of opening below it',()=>{
  phoneHarness({},({rows,opened,scroll})=>{
    scroll(210);assert.deepEqual(opened(),['strategy']);
    scroll(1540);assert.deepEqual(opened(),['design']);
    assert.equal(rows[1].getBoundingClientRect().top,480);
    scroll(303);assert.deepEqual(opened(),['design']);
    scroll(1690);assert.deepEqual(opened(),['development']);
    assert.equal(rows[2].getBoundingClientRect().top,480);
  });
});

test('reverse scroll starts earlier, at 42vh, then reopens each previous service',()=>{
  phoneHarness({},({rows,opened,scroll})=>{
    scroll(1800);assert.deepEqual(opened(),[]);
    scroll(579);assert.deepEqual(opened(),[]);
    scroll(578);assert.deepEqual(opened(),['development']);
    assert.equal(rows[2].getBoundingClientRect().top,336);
    scroll(447);assert.deepEqual(opened(),['development']);
    scroll(446);assert.deepEqual(opened(),['design']);
    assert.equal(rows[1].getBoundingClientRect().top,336);
    scroll(315);assert.deepEqual(opened(),['design']);
    scroll(314);assert.deepEqual(opened(),['strategy']);
    assert.equal(rows[0].getBoundingClientRect().top,336);
  });
});

test('a small scroll bounce after opening Design does not reopen Strategy',()=>{
  phoneHarness({},({opened,scroll})=>{
    scroll(210);scroll(1002);assert.deepEqual(opened(),['design']);
    scroll(300);assert.deepEqual(opened(),['design']);
    scroll(285);assert.deepEqual(opened(),['strategy']);
  });
});
