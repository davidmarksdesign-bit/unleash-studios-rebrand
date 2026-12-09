import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceInFocus} from '../src/services.mjs';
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
