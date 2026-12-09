// Run from the repository: node scripts/measure-poster-fit.mjs
// Prints the neutral-pose calibration table used in public/index.html.
// Recalculate this when the model silhouette or the neutral camera changes.
import fs from 'node:fs';import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:192,height:192,close(){}});
const b=Uint8Array.from(fs.readFileSync(new URL('../public/assets/imac.glb', import.meta.url)));
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer,'');
const aim=new T.Group();aim.position.y=.035;aim.add(gltf.scene);gltf.scene.rotation.set(-.085,.27,0);
aim.updateMatrixWorld(true);
const pts=[];gltf.scene.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)pts.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));}});
const c=new T.PerspectiveCamera(33,1,.1,20), v=new T.Vector3();
function box(distance){
 c.position.set(0,0,distance);c.lookAt(0,-.06,0);c.updateMatrixWorld(true);
 const o=[Infinity,Infinity,-Infinity,-Infinity];
 for(const p of pts){v.copy(p).project(c);const x=v.x/2,y=-v.y/2;o[0]=Math.min(o[0],x);o[1]=Math.min(o[1],y);o[2]=Math.max(o[2],x);o[3]=Math.max(o[3],y);}
 return o;
}
const cal=Array.from({length:18},(_,i)=>box(1/(.05+i*.01)).map(v=>Math.round(v*1e5)/1e5));
console.log(JSON.stringify(cal));
let maxError=0;
for(let i=0;i<=300;i++){
 const d=4.63+i/300*(16.56-4.63),x=(1/d-.05)/.01,k=Math.floor(x),f=x-k;
 const expected=box(d);
 const actual=cal[k].map((v,j)=>v+(cal[k+1][j]-v)*f);
 maxError=Math.max(maxError,...expected.map((v,j)=>Math.abs(v-actual[j])));
}
console.log('Bound interpolation, worst at 1000px optical height:',maxError*1000,'CSS pixels');
for(const [w,h,n] of [[320,568,60],[390,844,60],[430,932,60],[650,760,60],[651,760,74],[768,1024,74],[1440,900,74],[1920,1080,74]]){
 const H=h-n,r=w/H,d=(w<=650?4.78:4.63)*Math.max(1,(w<=650?1.20:1.43)/Math.max(.4,r));
 const [l,t,rr,bb]=box(d);
 console.log(w,h,n,[l*H+w/2,t*H+n+H/2,rr*H+w/2,bb*H+n+H/2].map(v=>Math.round(v*100)/100));
}
