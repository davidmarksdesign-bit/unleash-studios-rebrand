import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRatio, holdRenderBuffer } from '../src/render-quality.mjs';
const phone={width:390,height:844,dpr:3,mobile:true};
test('high-density phones sharpen after motion without increasing the desktop cap',()=>{
  assert.ok(renderRatio({...phone,moving:false})>2.4);
  assert.equal(renderRatio({...phone,moving:true}),1.75);
  assert.equal(renderRatio({...phone,moving:true,slow:true}),1.35);
  assert.equal(renderRatio({...phone,moving:false,slow:true}),2);
  assert.equal(renderRatio({...phone,mobile:false}),1.7);
});
test('caps the pixel count and never exceeds the native pixel density',()=>{
  for(const [width,height] of [[320,568],[430,932],[932,430],[1400,1000]]){
    const dpr=renderRatio({width,height,dpr:3,mobile:true,moving:false});
    assert.ok(width*height*dpr*dpr<=2_050_001);
  }
  assert.equal(renderRatio({...phone,dpr:1,moving:false}),1);
});

test('swiping through Services reduces only the mobile moving buffer',()=>{
  assert.equal(renderRatio({...phone,moving:true,servicesVisible:true}),1.35);
  assert.equal(renderRatio({...phone,moving:true,servicesVisible:false}),1.75);
  assert.equal(renderRatio({...phone,moving:false,servicesVisible:true}),renderRatio({...phone,moving:false}));
  assert.equal(renderRatio({...phone,mobile:false,moving:true,servicesVisible:true}),1.7);
});

test('a fold holds the current buffer, except for a real resize or first render',()=>{
  assert.equal(holdRenderBuffer({folding:true,currentRatio:1.35}),true);
  assert.equal(holdRenderBuffer({folding:true,force:true,currentRatio:1.35}),false);
  assert.equal(holdRenderBuffer({folding:true,currentRatio:0}),false);
  assert.equal(holdRenderBuffer({folding:false,currentRatio:1.35}),false);
});
