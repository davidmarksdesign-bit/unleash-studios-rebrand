import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceInFocus,phoneServiceZone,phoneNoteVisible,mountServices} from '../src/services.mjs';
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

test('phone reveals animate contents without changing track height or writing the scroll position',()=>{
  const css=readFileSync(new URL('../public/site.css',import.meta.url),'utf8');
  const js=readFileSync(new URL('../src/services.mjs',import.meta.url),'utf8');
  assert.match(css,/\[data-phone-flow="true"\] \.service-note\{\s*grid-template-rows:1fr/);
  assert.match(css,/transition:transform \.32s[^}]*opacity \.24s/);
  assert.doesNotMatch(css,/transition:grid-template-rows/);
  assert.doesNotMatch(js,/scroll(?:To|By)\s*\(/);
  assert.match(js,/body.insertBefore\(media\[i\],body.querySelector\('\.service-individual'\)\)/);
});

const phoneRows=[{top:650,bottom:1480},{top:1482,bottom:2312},{top:2314,bottom:3144}];
const zone=(y,previous)=>phoneServiceZone(phoneRows.map(({top,bottom})=>({top:top-y,bottom:bottom-y})),previous,800);

test('phone zones stay fixed during forward and reverse handoffs',()=>{
  assert.equal(zone(209,-1),-1);
  assert.equal(zone(210,-1),0);
  assert.equal(zone(1001,0),0);
  assert.equal(zone(1002,0),1);
  assert.equal(zone(1400,1),1);
  assert.equal(zone(1834,1),2);
  assert.equal(zone(2664,2),-1);
  assert.equal(zone(2600,-1),2);
  assert.equal(zone(1778,2),2);
  assert.equal(zone(1777,2),1);
  assert.equal(zone(946,1),1);
  assert.equal(zone(945,1),0);
  assert.equal(zone(114,0),0);
  assert.equal(zone(113,0),-1);
});

test('small reverse bounces and row margins cannot retrigger adjacent panels',()=>{
  assert.equal(zone(1002,0),1);
  assert.equal(zone(985,1),1);
  assert.equal(zone(1000,1),1);
  assert.equal(zone(995,1),1);
  assert.equal(zone(945,1),0);
  assert.equal(zone(955,0),0);
});

function phoneHarness({reduced=false}={},check){
  const originals=new Map();
  const inject=(name,value)=>{originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});};
  const queue=[],handlers={};
  let y=0,reflows=0,measurements=0;
  inject('innerHeight',800);
  inject('matchMedia',()=>({matches:true,addEventListener(){}}));
  inject('addEventListener',(name,fn)=>{handlers[name]=fn;});
  inject('requestAnimationFrame',fn=>queue.push(fn));
  inject('window',{get scrollY(){return y;},scrollTo(){throw Error('unexpected scroll write');}});
  const part=()=>({attrs:{},handlers:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;}});
  const rows=['strategy','design','development'].map((service,i)=>{
    const button=part(),note=part();
    note.getBoundingClientRect=()=>{
      measurements++;
      return {top:phoneRows[i].top+74-y,bottom:phoneRows[i].bottom-16-y};
    };
    return {button,note,dataset:{service},querySelector:s=>s==='button'?button:s==='.service-note'?note:null,getBoundingClientRect(){
      measurements++;
      return {top:phoneRows[i].top-y,bottom:phoneRows[i].bottom-y};
    }};
  });
  const section={...part(),dataset:{},querySelectorAll:()=>rows};
  const paint=()=>{while(queue.length)queue.shift()();};
  try{
    mountServices(section,{reduced,onLayoutChange:()=>reflows++});
    paint();
    check({section,rows,scroll:n=>{y=n;handlers.scroll?.();paint();},tap:i=>{rows[i].button.handlers.click();paint();},
      getReflows:()=>reflows,getMeasurements:()=>measurements});
  }finally{
    for(const [name,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
  }
}

test('phone scroll highlights one service without hiding adjacent details on screen',()=>{
  phoneHarness({},({section,rows,scroll,getReflows,getMeasurements})=>{
    assert.equal(section.dataset.phoneFlow,'true');
    scroll(210);assert.equal(section.dataset.active,'strategy');
    scroll(1002);assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['false','false',undefined]);
    assert.deepEqual(rows.map(row=>row.dataset.current),['false','true','false']);
    scroll(1834);assert.equal(section.dataset.active,'development');
    scroll(1777);assert.equal(section.dataset.active,'design');
    assert.deepEqual(rows.map(row=>row.note.attrs['aria-hidden']),['true','false','false']);
    assert.deepEqual(rows.map(row=>row.dataset.current),['false','true','false']);
    scroll(945);assert.equal(section.dataset.active,'strategy');
    assert.equal(getReflows(),0);
    assert.equal(getMeasurements(),6);
  });
});

test('manual toggle holds until leaving the zone; reduced motion remains tap-only',()=>{
  phoneHarness({},({section,scroll,tap})=>{
    scroll(210);tap(0);assert.equal(section.dataset.active,'none');
    scroll(450);assert.equal(section.dataset.active,'none');
    scroll(1002);assert.equal(section.dataset.active,'design');
  });
  phoneHarness({reduced:true},({section,scroll,tap})=>{
    assert.equal(section.dataset.phoneFlow,'false');
    scroll(210);assert.equal(section.dataset.active,undefined);
    tap(1);scroll(2100);assert.equal(section.dataset.active,'design');
  });
});

test('returning from the footer reveals the last bullets before the focus accent switches',()=>{
  phoneHarness({},({section,rows,scroll})=>{
    scroll(3300);assert.equal(section.dataset.active,'none');
    scroll(3070);assert.equal(section.dataset.active,'none');
    assert.equal(rows[2].note.attrs['aria-hidden'],'false');
    scroll(2650);assert.equal(section.dataset.active,'development');
  });
  assert.equal(phoneNoteVisible({top:900,bottom:1200},100,800),true);
  assert.equal(phoneNoteVisible({top:900,bottom:1200},1212,800),false);
});
