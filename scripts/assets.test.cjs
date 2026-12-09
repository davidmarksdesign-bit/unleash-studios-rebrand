const test = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync, existsSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '../public');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('offline-ready local asset paths and navigation targets resolve', () => {
  const html = read('index.html');
  for (const [,path] of html.matchAll(/(?:src|href)="((?:assets\/[^"]+)|app.js|site.css)"/g)) {
    assert(existsSync(resolve(root, path)), path);
  }
  for (const [,id] of html.matchAll(/href="#([^"]+)"/g)) {
    assert(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /noindex,nofollow/);
});

test('both bundled models are complete GLB 2.0 files', () => {
  for (const file of ['imac.glb','logo.glb']) {
    const glb = readFileSync(resolve(root,'assets',file));
    assert.equal(glb.toString('ascii',0,4),'glTF');
    assert.equal(glb.readUInt32LE(4),2);
    assert.equal(glb.readUInt32LE(8),glb.length);
  }
  assert(readdirSync(resolve(root,'assets')).length>=7);
});

test('Clay Passage sits in the nav while the marquee keeps its drawn asterisks', () => {
  const html = read('index.html');
  const [,nav] = html.match(/class="nav-brand"[^>]*>([\s\S]*?)<\/a>/);
  assert.match(nav, /<svg class="nav-passage"/);
  const markPaths = svg => [...svg.matchAll(/<path d="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(markPaths(nav), markPaths(read('favicon-clay-circle.svg')));
  assert.match(read('site.css'), /\.nav-brand\{[^}]*color:var\(--clay\)/);
  assert.equal((html.match(/class="word-tile"[^>]*><span class="word-unit">[^<]*<span class="word-star"><svg/g) ?? []).length, 3);
  assert.doesNotMatch(html, /✳|nav-arch/);
});

test('portable geometry keeps its detail within the model download budget', () => {
  for (const [file,triangleCount,maxBytes] of [
    ['imac.glb',75306,675000],['logo.glb',6456,65000]
  ]) {
    const glb = readFileSync(resolve(root,'assets',file));
    assert.ok(glb.length < maxBytes, file);
    const schema = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    assert.ok(schema.extensionsUsed.includes('EXT_meshopt_compression'),file);
    const triangles = schema.meshes.flatMap(mesh=>mesh.primitives)
      .reduce((total,p)=>total+schema.accessors[p.indices].count/3,0);
    assert.equal(triangles,triangleCount,file);
  }
});

test('brand metadata uses static, absolute share URLs and the Clay on Paper Passage favicon', () => {
  const head = read('index.html').split('</head>')[0];
  assert.match(head, /<title>Unleash Studios \| Web Design &amp; Development<\/title>/);
  assert.doesNotMatch(head, /iMac Hero Prototype/);
  assert.match(head, /property="og:title" content="Unleash Studios \| Web Design &amp; Development"/);
  assert.match(head, /property="og:url" content="https:\/\/unleashstudios.dev\/"/);
  const [,card] = head.match(/property="og:image" content="https:\/\/unleashstudios.dev\/(assets\/[^"]+)"/);
  assert.equal(readFileSync(resolve(root, card)).toString('ascii', 8, 12), 'WEBP');
  for(const file of ['favicon.ico','favicon-clay-circle.svg','apple-touch-icon.png']){
    assert.ok(head.includes(`href="${file}`));
    assert.ok(existsSync(resolve(root, file)));
  }
  const icon = read('favicon-clay-circle.svg');
  assert.match(icon, /#A45440/);
  assert.match(icon, /<circle [^>]*fill="#FAF8F2"/);
  assert.doesNotMatch(icon, /#222826|<image/);
});

test('the web iMac includes the reference hardware and embedded speaker details', () => {
  const bytes = readFileSync(resolve(root, 'assets/imac.glb'));
  const schema = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  for (const name of ['Fold-down front support', 'Front clear rounded foot', 'Rear clear rounded foot', 'Inset Apple badge body face', 'Inset Apple badge leaf face', 'Face hardware · CD tray face', 'Face hardware · Pearl power button', 'CRT Live Surface']) {
    assert.ok(schema.nodes.some(n => n.name?.startsWith(name)), name);
  }
  assert.equal(schema.images.filter(i => i.name?.startsWith('Baked ') && i.mimeType === 'image/jpeg' && i.bufferView != null).length, 2);
  const grilles = schema.materials.filter(m => m.name?.startsWith('Bondi grille'));
  assert.equal(grilles.length, 2);
  for (const grille of grilles) {
    const transmission = grille.extensions.KHR_materials_transmission;
    assert.equal(transmission.transmissionFactor, .47);
    const mask = schema.images[schema.textures[transmission.transmissionTexture.index].source];
    assert.ok(mask.name.startsWith('Bondi plastic transmission') && mask.bufferView != null);
    assert.ok(grille.extensions.KHR_materials_volume.thicknessFactor > 0);
  }
});

// Decode the deployed GLB, not the Blender source. A bad index slice can
// cross the chin even when the speaker vertices and bounds look correct.
test('every web speaker triangle clears the front housing', async () => {
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
  const {Vector3}=await import('three');
  // The geometry assertion doesn't need browser pixel decoding.
  const previousSelf=globalThis.self, previousBitmap=globalThis.createImageBitmap;
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async () => ({width:192,height:192,close() {}});
  let scene;
  try {
    const bytes=readFileSync(resolve(root,'assets/imac.glb'));
    ({scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(Uint8Array.from(bytes).buffer,''));
  } finally {
    if(previousSelf===undefined)delete globalThis.self;else globalThis.self=previousSelf;
    if(previousBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=previousBitmap;
  }
  scene.updateMatrixWorld(true);
function meshTris(g){
 const pos=g.geometry.attributes.position;const points=[];
 for(let i=0;i<pos.count;i++)points.push(new Vector3().fromBufferAttribute(pos,i).applyMatrix4(g.matrixWorld).toArray());
 const out=[];const ix=g.geometry.index.array;
 for(let i=0;i<ix.length;i+=3)out.push([points[ix[i]],points[ix[i+1]],points[ix[i+2]]]);return out;
}
 const caseM=scene.children.find(o=>o.name.startsWith('One_continuous_shell'));
 const body=caseM.children.flatMap(meshTris);
 const indexed=new Map(),dy=.022;
 for(const t of body){
  const mx=[Math.min(...t.map(p=>p[0])),Math.max(...t.map(p=>p[0]))],my=[Math.min(...t.map(p=>p[1])),Math.max(...t.map(p=>p[1]))];
  if(mx[0]>.9||mx[1]<-.9||my[0]>-.3||my[1]<-.84)continue;
  for(let i=Math.floor(mx[0]/dy);i<=Math.floor(mx[1]/dy);i++)for(let j=Math.floor(my[0]/dy);j<=Math.floor(my[1]/dy);j++){const k=i+':'+j;if(!indexed.has(k))indexed.set(k,[]);indexed.get(k).push(t)}
 }
 function front(x,y){
  const ts=indexed.get(Math.floor(x/dy)+':'+Math.floor(y/dy))??[];
  let result=-Infinity;
  for(const [a,b,c] of ts){
   const q=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(q)<1e-8)continue;
   const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/q,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/q;
   if(u>=-.000001&&v>=-.000001&&u+v<=1.000001)result=Math.max(result,a[2]*u+b[2]*v+c[2]*(1-u-v));
  }
  return result;
 }
 const details=scene.children.find(o=>o.name.startsWith('G3_interior_and_exterior_details'));
 const speakers=details.children.filter(o=>o.material.name.startsWith('Bondi grille'));
 assert.equal(speakers.length,2);
 const face=scene.children.filter(o=>o.name.startsWith('Face_hardware'));
 assert.equal(face.length,8);
 const tray=face.find(o=>o.name.includes('CD_tray_face'));
 const button=face.find(o=>o.name.includes('Pearl_power_button'));
 const trayV=meshTris(tray).flat(),buttonV=meshTris(button).flat();
 assert.ok(Math.max(...trayV.map(p=>p[0]))<Math.min(...buttonV.map(p=>p[0])));
 for(const g of face)for(const tri of meshTris(g))for(const p of [...tri, [0,1,2].map(k=>tri.reduce((sum,v)=>sum+v[k],0)/3)]){
   assert.ok(p[2]-front(p[0],p[1])>.002,g.name+' crosses the front housing');
 }
 for(const g of speakers){
  let min=Infinity,max=-Infinity,bad=0,n=0,miss=0;
  const tt=meshTris(g);assert.equal(tt.length,60);for(const [a,b,c] of tt){for(let i=0;i<=16;i++)for(let j=0;j<=16-i;j++){
    const [x,y,z]=[0,1,2].map(k=>(a[k]*i+b[k]*j+c[k]*(16-i-j))/16);
    const shell=front(x,y);if(!Number.isFinite(shell)){miss++;continue;}
    const gap=z-shell;min=Math.min(min,gap);max=Math.max(max,gap);bad+=gap<0;n++;
  }}

  assert.equal(miss,0,g.material.name+' should sit on the chin');
  assert.equal(n,9180,g.material.name);
  assert.equal(bad,0,g.material.name+' crosses the chin');
  assert.ok(min>.002 && max<.025,g.material.name+' should stay close to the housing');
 }
});

test('startup renders the refreshed hardware before the WebGL handoff', () => {
  const html=read('index.html');
  assert.match(html, /id="poster" src="assets\/imac-poster-hardware\.webp" alt="" fetchpriority="high"/);
  assert.doesNotMatch(html, /assets\/imac-poster\.webp/);
  const still=readFileSync(resolve(root,'assets/imac-poster-hardware.webp'));
  assert.equal(still.toString('ascii',8,16),'WEBPVP8X');
  assert.ok((still[20]&0x10)!==0,'poster retains transparent edges');
  assert.equal(still.readUIntLE(24,3)+1,708);
  assert.equal(still.readUIntLE(27,3)+1,605);
  assert.ok(still.length<43500,'poster remains smaller than the old still');
});

test('poster fits the neutral WebGL silhouette before the GLB is ready', () => {
  const {runInNewContext}=require('node:vm');
  const html=read('index.html');
  const [,script]=html.match(/<script id="imac-poster-fit">([\s\S]*?)<\/script>/);
  for (const [width,height,inset,expected] of [
    [320,568,60,[80.47,205.01,270.08,394.17]],
    [390,844,60,[98.52,320.97,326.82,546.85]],
    [650,760,60,[160.75,180.95,558.08,586.78]],
    [651,760,74,[183.96,220.84,524.70,565.87]],
    [1440,900,74,[454.14,111.91,1104.25,792.06]]
  ]) {
    const v={};
    const model={clientWidth:width,clientHeight:height,dataset:{},style:{setProperty:(k,x)=>v[k]=parseFloat(x)}};
    const context={matchMedia:()=>({matches:false}),document:{
      getElementById:()=>model,querySelector:()=>({offsetHeight:inset}),
      body:{classList:{contains:()=>false}}
    }};
    runInNewContext(script,context);
    const l=v['--poster-left'],t=v['--poster-top'],w=v['--poster-width'],h=v['--poster-height'];
    const actual=[l+w*124/708,t,l+w*667/708,t+h*568/605];
    assert.ok(actual.every((v,i)=>Math.abs(v-expected[i])<.5),`viewport ${width}: ${actual}`);
    assert.equal(model.dataset.posterFit,'true');
  }
  for (const file of ['imac.glb','logo.glb']){
    const line=html.split('\n').find(row=>row.includes('href="assets/'+file+'"'));
    assert.match(line,/as="fetch" crossorigin="anonymous" media="\(prefers-reduced-motion: no-preference\)"/);
  }
});


test('iMac startup draws before exposing the canvas and skips the hold below the hero', () => {
  const {runInNewContext}=require('node:vm');
  const source=read('../src/app.js');
  const block=source.slice(source.lastIndexOf('  // The first draw compiles'));
  assert.match(source,/resize\(\);[\s\S]*?render\(0,0,true\);/);
  for(const [scrollY,lost] of [[0,false],[240,false],[0,true]]){
    const events=[], c={
      context:{isContextLost:()=>lost},scrollY,handoffDuration:140,handoffUntil:0,
      requestAnimationFrame:fn=>{events.push(fn);return events.length;},frame(){},
      render:(...args)=>events.push(args),
      model:{style:{setProperty:(k,v)=>events.push([k,v])},dataset:new Proxy({},{
        set:(target,k,v)=>{events.push([k,v]);return Reflect.set(target,k,v);}
      })}
    };
    runInNewContext(block.slice(0,block.lastIndexOf('}')),c);
    assert.equal(events.length,1,'the poster stays put before the next browser frame');
    events.shift()(100);
    if(lost){assert.deepEqual(events,[]);continue;}
    assert.deepEqual(events[0],[0,0,scrollY===0]);
    assert.deepEqual(events[1],['--poster-fade',scrollY===0?'140ms':'0ms']);
    assert.deepEqual(events[2],['ready','true']);
    assert.equal(c.handoffUntil,scrollY===0?240:0);
  }
});

test('startup fades just the still so the backdrop cannot flash through both layers',()=>{
  const css=read('site.css').split('/* Reveal the fully drawn canvas')[1];
  assert.match(css,/\.model #poster\{z-index:1\}/);
  assert.match(css,/transition:opacity var\(--poster-fade,0ms\) linear/);
  assert.doesNotMatch(css,/canvas\{transition/);
});
