import test from 'node:test';
import assert from 'node:assert/strict';
import { projectFrame, marqueeFrame, advanceWorkProgress } from '../src/featured-work.mjs';

test('three projects have stable reading positions',()=>{
  [0,1,2].forEach(i=>assert.deepEqual(projectFrame((i+.5)/3,3),{active:i,angle:i*180,faces:[i]}));
  assert.equal(projectFrame(-.2,3).angle,0);
  assert.equal(projectFrame(1.2,3).angle,360);
});
test('flip exchanges face and label exactly at edge-on',()=>{
  [1,2].forEach(i=>{
    const edge=i/3;
    const pre=projectFrame(edge-.001,3), mid=projectFrame(edge,3), post=projectFrame(edge+.001,3);
    assert.equal(pre.active,i-1);assert.equal(post.active,i);
    assert.equal(mid.angle,i*180-90);
    assert.deepEqual(mid.faces,[i-1,i]);
    assert.ok(pre.angle<mid.angle&&mid.angle<post.angle);
  });
});
test('angle is monotone going down and reversible going up',()=>{
  const read=k=>projectFrame(k/300,3).angle;
  const angles=Array.from({length:301},(_,i)=>read(i));
  assert.ok(angles.every((angle,i)=>i===0||angle>=angles[i-1]));
  assert.deepEqual(Array.from({length:301},(_,i)=>read(300-i)),[...angles].reverse());
});
test('paused scroll changes selection without rotating through intermediate angles',()=>{
  assert.deepEqual(projectFrame(1/3,3,true),{active:1,angle:180,faces:[1]});
});
test('title climbs independently through a fixed-height mask',()=>{
  const edge=1/3;
  assert.deepEqual(marqueeFrame(.15,3),[[0,0]]);
  const mid=marqueeFrame(edge,3);
  assert.deepEqual(mid,[[0,-102],[1,102]]);
  assert.ok(marqueeFrame(edge-.015,3)[0][1]<0);
  assert.ok(marqueeFrame(edge+.015,3)[1][1]<102);
  assert.deepEqual(marqueeFrame(.5,3),[[1,0]]);
  assert.deepEqual(marqueeFrame(edge,3,true),[[1,0]]);
});
test('a two-project wheel jump renders both turns instead of skipping the middle project',()=>{
  const read=(start,end)=>{
    let p=start;
    const visited=[];
    let prior=projectFrame(p,3).angle;
    for(let i=0;i<100&&p!==end;i++){
      p=advanceWorkProgress(p,end,1000/60,3);
      const frame=projectFrame(p,3);
      assert.ok(Math.abs(frame.angle-prior)<31);
      prior=frame.angle;
      if(visited.at(-1)!==frame.active)visited.push(frame.active);
    }
    assert.equal(p,end);
    return visited;
  };
  assert.deepEqual(read(.1,.9),[0,1,2]);
  assert.deepEqual(read(.9,.1),[2,1,0]);
});
test('rapid direction changes reroute the same progress without snapping or overshooting',()=>{
  const a=advanceWorkProgress(.35,.9,16,3);
  const b=advanceWorkProgress(a,.07,16,3);
  assert.ok(a>.35&&a<.9);
  assert.ok(b<a&&b>.07);
  assert.ok(advanceWorkProgress(.3,1,1000,3)-.3<.04);
});