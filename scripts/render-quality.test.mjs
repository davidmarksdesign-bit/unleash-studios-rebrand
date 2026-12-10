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

test('accordion open, replacement and close do not reverse the model phase',async()=>{
  const {createScrollRotation}=await import('../src/scroll-rotation.mjs');
  const rotation=createScrollRotation(2600);
  for(const [before,after,end] of [[1300,1530,3250],[1660,1150,2850],[1550,1275,2600]]){
    const phase=rotation.phaseAt(before);
    rotation.rebase(after,end,phase);
    assert.equal(rotation.phaseAt(after),phase);
    assert.ok(rotation.phaseAt(after+25)>phase);
    assert.ok(rotation.phaseAt(after-25)<phase);
    assert.equal(rotation.phaseAt(0),0);
    assert.equal(rotation.phaseAt(end),1);
  }
});
test('an upward accordion handoff preserves the phase across tail compensation',async()=>{
  const {createScrollRotation}=await import('../src/scroll-rotation.mjs');
  const rotation=createScrollRotation(2900);
  const phase=rotation.phaseAt(1700);
  rotation.rebase(2200,3430,phase);
  assert.equal(rotation.phaseAt(2200),phase);
  assert.ok(rotation.phaseAt(2199)<phase);
  assert.ok(rotation.phaseAt(2201)>phase);
});
