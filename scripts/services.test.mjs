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
