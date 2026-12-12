import test from 'node:test';
import assert from 'node:assert/strict';
import { mountFeaturedWork, projectFrame, marqueeFrame, advanceWorkProgress, advanceWorkMomentum } from '../src/featured-work.mjs';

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
test('a fast flick rolls across the intermediate hold, but each edge still swaps on cue',()=>{
  assert.equal(projectFrame(.51,3).angle,180);
  const a=projectFrame(.49,3,false,1), b=projectFrame(.51,3,false,1);
  assert.ok(a.angle<180&&b.angle>180);
  [1,2].forEach(i=>assert.equal(projectFrame(i/3,3,false,1).angle,i*180-90));
  assert.equal(projectFrame(1,3,false,1).angle,360);
  assert.equal(projectFrame(.54,3,true,1).angle,180);
});
test('momentum builds from a fast input in either direction and eases to rest',()=>{
  let m=0;
  for(let i=0;i<9;i++)m=advanceWorkMomentum(m,-3,16);
  assert.ok(m>.9&&m<=1);
  assert.equal(advanceWorkMomentum(0,.4,16),0);
  let prior=m;
  for(let i=0;i<50;i++){m=advanceWorkMomentum(m,0,16);assert.ok(m<=prior);prior=m;}
  assert.equal(m,0);
});
test('small inputs ease and equal scroll steps carry even speed through the handoff',()=>{
  for(const edge of [1,2])for(const direction of [1,-1]){
    const center=edge/3;
    const target=center+.003*direction;
    const first=advanceWorkProgress(center,target,16,3);
    assert.ok(direction*(first-center)>0&&direction*(target-first)>0);
    const angles=Array.from({length:13},(_,i)=>projectFrame((edge+direction*(i-6)*.015)/3,3).angle);
    const steps=angles.slice(1).map((angle,i)=>direction*(angle-angles[i]));
    assert.ok(steps.every(d=>d>0&&d<7));
    assert.ok(Math.max(...steps)-Math.min(...steps)<.01);
  }
});
test('the mounted stage sends the full scroll-driven flip through the existing CSS angle',t=>{
  let time=0, nextId=0, callbacks=new Map(), opts;
  const replace=(name,value)=>{
    const prior=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
    t.after(()=>prior?Object.defineProperty(globalThis,name,prior):delete globalThis[name]);
  };
  replace('requestAnimationFrame',fn=>{callbacks.set(++nextId,fn);return nextId;});
  replace('cancelAnimationFrame',id=>callbacks.delete(id));
  replace('performance',{now:()=>time});
  replace('document',{activeElement:null});
  const node=()=>{
    const props=new Map(),attrs=new Set();
    return {props,attrs,style:{setProperty:(key,val)=>props.set(key,val),removeProperty:key=>props.delete(key)},
      toggleAttribute:(key,val)=>val?attrs.add(key):attrs.delete(key),setAttribute:key=>attrs.add(key),
      removeAttribute:key=>attrs.delete(key),contains:()=>false,addEventListener:()=>{},removeEventListener:()=>{}};
  };
  const section=node(),stage=node(),cards=[node(),node(),node()],ribbons=[node(),node(),node()];
  section.dataset={};
  section.querySelector=k=>({'.work-stage':stage,'.work-track':{}}[k]??null);
  section.querySelectorAll=k=>k==='.work-project'?cards:ribbons;
  const trigger={progress:1/6,kill:()=>{}};
  const clean=mountFeaturedWork(section,{gsap:{matchMedia:()=>({add:(_,fn)=>fn(),revert:()=>{}})},
    ScrollTrigger:{create:o=>{opts=o;return trigger;}}});
  const active=()=>cards.findIndex(card=>card.attrs.has('data-work-current'));
  const angle=()=>parseFloat(section.props.get('--work-angle'));
  const tick=()=>{time+=1000/60;let run=[...callbacks.values()];callbacks.clear();run.forEach(fn=>fn(time));};
  const seek=p=>{trigger.progress=p;opts.onUpdate(trigger);let trace=[];for(let i=0;callbacks.size&&i<160;i++){tick();trace.push([angle(),active()]);}return trace;};
  assert.equal(angle(),0);
  const forward=seek(5/6);
  assert.equal(angle(),360);
  assert.deepEqual([...new Set(forward.map(([,i])=>i))],[0,1,2]);
  assert.ok(forward.some(([a])=>a>45&&a<135)&&forward.some(([a])=>a>225&&a<315));
  const reverse=seek(1/6);
  assert.equal(angle(),0);
  assert.deepEqual([...new Set(reverse.map(([,i])=>i))],[2,1,0]);
  assert.ok(reverse.some(([a])=>a>45&&a<135)&&reverse.some(([a])=>a>225&&a<315));
  assert.equal(active(),0);
  assert.equal(ribbons[0].props.get('--work-title-y'),'0%');
  clean();
});
