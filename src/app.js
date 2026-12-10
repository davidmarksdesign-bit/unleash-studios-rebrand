import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mountMarquees } from './marquee.mjs';
import { mountServices } from './services.mjs';
import { mountFeaturedWork } from './featured-work.mjs';
import { createScrollRotation } from './scroll-rotation.mjs';
import { renderRatio, holdRenderBuffer, SCROLL_SETTLE_MS } from './render-quality.mjs';
gsap.registerPlugin(ScrollTrigger);

const model=document.getElementById('model');
const pauseButton=document.querySelector('.motion');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stage=document.querySelector('.scene');
const hero=document.querySelector('.hero');
const contact=document.querySelector('#contact');
const callLink=contact.querySelector('.call-link');
const word=document.querySelector('.word-track');
const finePointer=matchMedia('(any-hover: hover) and (any-pointer: fine)');
const projects=document.querySelector('.project-track');
const modes=new URLSearchParams(location.search);
// This review link should reload from the hero, not restore a prior test
// position. Explicit navigation links and the production URL keep defaults.
if(modes.has('preview')&&!location.hash){
  history.scrollRestoration='manual';
  window.scrollTo({top:0,behavior:'instant'});
}
const thumb=modes.has('thumb');
const stillProbe=!thumb&&modes.get('imac')==='still';
const motion=(!thumb&&!reduced.matches)
  ?mountMarquees({hero,word,projects,button:pauseButton})
  :null;
// Keep the accordion from anchoring the viewport during a nav-requested move.
let navTravel=0;
const stopNav=()=>{if(navTravel)cancelAnimationFrame(navTravel);navTravel=0;};
const anchorY=target=>{
  const root=document.documentElement,scroller=document.scrollingElement||root;
  const top=target.getBoundingClientRect().top+scrollY;
  const padding=parseFloat(getComputedStyle(root).scrollPaddingTop)||0;
  const margin=parseFloat(getComputedStyle(target).scrollMarginTop)||0;
  return Math.max(0,Math.min(top-padding-margin,scroller.scrollHeight-scroller.clientHeight));
};
document.querySelector('.nav-frame')?.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href^="#"]');
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  if(reduced.matches||motion?.paused)return;
  const hash=link.getAttribute('href'),target=document.getElementById(hash.slice(1));
  if(!target)return;
  event.preventDefault();stopNav();
  const from=scrollY,distance=Math.abs(anchorY(target)-from);
  const duration=Math.min(540,Math.max(260,225+distance*.07));
  let start;
  const move=time=>{
    start??=time;
    const progress=distance<2?1:Math.min(1,(time-start)/duration);
    const ease=progress<.5?4*progress**3:1-((-2*progress+2)**3)/2;
    window.scrollTo({top:from+(anchorY(target)-from)*ease,behavior:'instant'});
    if(progress<1){navTravel=requestAnimationFrame(tick);return;}
    if(location.hash!==hash)history.pushState(null,'',hash);
    if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
    requestAnimationFrame(()=>{if(navTravel===endFrame)navTravel=0;});
  };
  let endFrame=0;
  const tick=time=>{endFrame=navTravel;move(time);};
  navTravel=requestAnimationFrame(tick);
});
for(const type of ['wheel','touchstart','popstate'])addEventListener(type,stopNav,{passive:true});
addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))stopNav();});

const services=document.querySelector('.services');
let captureRotationLayout=()=>null;
mountServices(services,{
  motion,gsap,reduced:reduced.matches||thumb,isNavTravel:()=>Boolean(navTravel),
  onBeforeLayoutChange:()=>captureRotationLayout(),onLayoutChange:()=>ScrollTrigger.refresh()
});
const work=document.querySelector('#featured-work');
mountFeaturedWork(work,{motion,gsap,ScrollTrigger,reduced:reduced.matches||thumb});
if(work&&!thumb&&!reduced.matches){
  // The section provides the occlusion. Only suppress the ambient halo so its
  // brightness cannot outline the section edge. Never move or fade the model here.
  const halo={mask:0};
  gsap.to(halo,{mask:1,ease:'sine.inOut',
    scrollTrigger:{trigger:work,start:'top 96%',end:'top 45%',scrub:true},
    onUpdate:()=>stage.style.setProperty('--work-halo-mask',String(halo.mask))});
}
reduced.addEventListener('change',()=>location.reload());

// As at Contact, scroll picks a palette; time carries it through the ease.
const paletteEase={duration:.96,ease:'sine.inOut'};
const intro=document.querySelector('.studio-intro');
if(intro&&!reduced.matches&&!thumb){
  const paragraph=intro.querySelector('p');
  if(paragraph&&CSS.supports('background-clip','text')){
    intro.dataset.inkSequence='';
    const range=document.createRange();
    range.selectNodeContents(paragraph);
    const measureInk=()=>{
      const lines=[...range.getClientRects()].filter(r=>r.width>0);
      if(!lines.length)return;
      const block=paragraph.getBoundingClientRect();
      const lineHeight=parseFloat(getComputedStyle(paragraph).lineHeight);
      const paints=[],positions=[],sizes=[];
      lines.forEach((line,i)=>{
        const edge=`clamp(0%,calc((var(--intro-ink,1) * ${lines.length} - ${i}) * 100%),100%)`;
        paints.push(`linear-gradient(to right,var(--charcoal) max(0%,calc(${edge} - 3%)),transparent ${edge})`);
        positions.push(`${Math.max(0,line.left-block.left)}px ${i*lineHeight}px`);
        sizes.push(`${Math.ceil(line.width)+2}px ${lineHeight+1}px`);
      });
      paragraph.style.setProperty('--intro-line-paints',paints.join(','));
      paragraph.style.setProperty('--intro-line-positions',positions.join(','));
      paragraph.style.setProperty('--intro-line-sizes',sizes.join(','));
      paragraph.dataset.inkLines='';
    };
    const ink={mix:0};
    let inkPaused=Boolean(motion?.paused);
    const paintInk=()=>paragraph.style.setProperty('--intro-ink',inkPaused?'1':String(ink.mix));
    measureInk();
    const lineObserver=new ResizeObserver(measureInk);
    lineObserver.observe(paragraph);
    document.fonts.ready.then(()=>{measureInk();ScrollTrigger.refresh();});
    // A soft start and finish, with a near-constant pace through the middle.
    const inkEase=t=>.55*t+.45*t*t*(3-2*t);
    gsap.to(ink,{mix:1,ease:inkEase,onUpdate:paintInk,scrollTrigger:{
      trigger:intro,start:'top top',end:'bottom bottom',scrub:.78
    }});
    motion?.subscribe(value=>{inkPaused=value;paintInk();});
    paintInk();
  }
}

// Palette transitions don't depend on WebGL or on a painted section wrapper.
function makePaletteLayer(paint,delay=0){
  const value={mix:0};
  const tween=gsap.to(value,{...paletteEase,mix:1,paused:true,onUpdate:()=>paint(value.mix)});
  const enter=gsap.delayedCall(delay,()=>tween.play()).pause();
  let active=null,instant=null;
  paint(0);
  return (next,snap)=>{
    if(next===active&&snap===instant)return;
    active=next;instant=snap;
    enter.pause(0);
    if(snap){tween.pause().progress(next?1:0);return;}
    if(!next)tween.reverse();
    else if(delay&&tween.progress()===0)enter.restart(true);
    else tween.play();
  };
}
function paletteAt({height,y,max,contactTop,introTop,introBottom}){
  const nearEnd=max-y<=Math.min(72,height*.10);
  if(contactTop<height&&(contactTop<=height*.30||nearEnd))return 'mint';
  if(introTop<=height*.66&&introBottom>height*.32)return 'clay';
  return 'paper';
}
const root=document.documentElement;
if(!thumb){
  // iOS can paint the area above the page with theme-color rather than CSS.
  // Use the same sRGB blend as the page (including the 12% Clay wash).
  const browserTint=document.querySelector('meta[name="theme-color"]');
  const colors=getComputedStyle(root);
  const parseBrandHex=name=>colors.getPropertyValue(name).trim().slice(1).match(/.{2}/g).map(v=>parseInt(v,16));
  const chalk=parseBrandHex('--chalk'),clay=parseBrandHex('--clay'),mint=parseBrandHex('--mint');
  let clayStep=0,mintStep=0;
  const paintBrowserTint=()=>{
    if(!browserTint)return;
    const bytes=chalk.map((base,i)=>{
      const wash=base+(clay[i]-base)*.12*clayStep;
      return Math.round(wash+(mint[i]-wash)*mintStep).toString(16).padStart(2,'0');
    });
    const next='#'+bytes.join('');
    if(browserTint.content!==next)browserTint.content=next;
  };
  const setClay=makePaletteLayer(mix=>{
    root.style.setProperty('--page-clay',`${mix*100}%`);
    clayStep=mix;paintBrowserTint();
    if(!reduced.matches)stage.style.setProperty('--intro-presence',String(mix));
  },.12);
  const setMint=makePaletteLayer(mix=>{
    root.style.setProperty('--page-mint',`${mix*100}%`);
    mintStep=mix;paintBrowserTint();
    document.body.dataset.scrollTheme=mix.toFixed(3);
  });
  let paletteFrame=0,paused=Boolean(motion?.paused);
  const readPalette=()=>{
    paletteFrame=0;
    const scroller=document.scrollingElement||root;
    const height=innerHeight;
    const introRect=intro?.getBoundingClientRect();
    const target=paletteAt({
      height,y:Math.max(0,scroller.scrollTop),max:Math.max(0,scroller.scrollHeight-scroller.clientHeight),
      contactTop:contact.getBoundingClientRect().top,
      introTop:introRect?.top??Infinity,introBottom:introRect?.bottom??-Infinity
    });
    const snap=paused||reduced.matches;
    setClay(target==='clay',snap);
    setMint(target==='mint',snap);
  };
  const syncPalette=()=>{if(!paletteFrame)paletteFrame=requestAnimationFrame(readPalette);};
  // Read the actual page position, including momentum that jumps between sections.
  addEventListener('scroll',syncPalette,{passive:true});
  addEventListener('resize',syncPalette,{passive:true});
  addEventListener('pageshow',syncPalette);
  addEventListener('hashchange',syncPalette);
  window.visualViewport?.addEventListener('resize',syncPalette,{passive:true});
  ScrollTrigger.addEventListener('refresh',syncPalette);
  motion?.subscribe(value=>{paused=value;syncPalette();});
  syncPalette();
}
if (reduced.matches && !thumb) {
  document.body.classList.add('static');
  projects?.parentElement.setAttribute('tabindex','0');
}
else if(stillProbe){
  // Same sticky geometry and live accordion, without creating a WebGL canvas.
  model.dataset.diagnostic='still';
}
else start().catch(error=>{
  console.warn('Using the static iMac poster:',error.message);
  document.body.classList.add('static');
  model.dataset.ready='false';
  requestAnimationFrame(()=>ScrollTrigger.refresh());
});

async function start(){
  const phone=matchMedia('(max-width: 650px), (hover: none) and (pointer: coarse)');
  const isMobile=()=>phone.matches;
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:thumb});
  if(!context) throw new Error('WebGL 2 unavailable');
  model.append(canvas);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:thumb});
  renderer.setClearColor(0,0);
  renderer.transmissionResolutionScale=isMobile()?.4:.5;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [body,logo]=await Promise.all([loader.loadAsync('assets/imac.glb'),loader.loadAsync('assets/logo.glb')]);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(33,1,.1,60);
  const aim=new T.Group(); aim.rotation.order='YXZ'; scene.add(aim);
  const mac=new T.Group(); aim.add(mac);
  scene.add(new T.HemisphereLight(0xe2fff5,0x414e51,1.35));
  const key=new T.DirectionalLight(0xfff0da,2.2);key.position.set(-3,5,5);scene.add(key);
  const rim=new T.DirectionalLight(0xc0f4f1,1.33);rim.position.set(3,1,-4);scene.add(rim);
  const generator=new T.PMREMGenerator(renderer); const room=new RoomEnvironment();
  const environment=generator.fromScene(room,.05);
  scene.environment=environment.texture;scene.environmentIntensity=.38;room.dispose();generator.dispose();

  const logoScene=new T.Scene();logoScene.background=new T.Color(0x061915);
  const logoCamera=new T.PerspectiveCamera(30,512/360,.1,20);
  logoCamera.position.z=4.55;
  logoScene.add(new T.HemisphereLight(0xb6fff0,0x43725b,2.3));
  const screenKey=new T.DirectionalLight(0xc9ffdc,2.5);screenKey.position.set(2,2,3);logoScene.add(screenKey);
  const rt=new T.WebGLRenderTarget(512,360,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const logoPivot=new T.Group();logoScene.add(logoPivot);
  mac.add(body.scene);
  logoPivot.add(logo.scene);
  logoPivot.scale.setScalar(.8);
  logo.scene.traverse(o=>{if(o.isMesh){o.material.emissive=new T.Color(0x237f63);o.material.emissiveIntensity=.38;}});
  const glassMaterial=new T.ShaderMaterial({
    uniforms:{feed:{value:rt.texture}},
    vertexShader:`
    varying vec2 vUv; varying vec3 vNormal; varying vec3 vEye;
    void main(){ vUv=vec2(uv.x,1.-uv.y); vec4 view=modelViewMatrix*vec4(position,1.0); vEye=-view.xyz; vNormal=normalMatrix*normal; gl_Position=projectionMatrix*view; }`,
    fragmentShader:`
    uniform sampler2D feed; varying vec2 vUv; varying vec3 vNormal; varying vec3 vEye;
    void main(){
      vec2 p=vUv*2.0-1.0;
      vec2 corner=max(abs(p)-vec2(.87,.82),0.0)/vec2(.13,.18);

      vec2 q=p*(1.+.075*dot(p,p))*.5+.5;
      vec3 phosphor=texture2D(feed,clamp(q,vec2(0.),vec2(1.))).rgb;
      float edge=1.-smoothstep(.40,1.36,length(p))*.62;
      float lines=.99+.01*sin(vUv.y*580.);
      vec3 n=normalize(vNormal), eye=normalize(vEye);
      float grazing=pow(1.-max(0.,dot(n,eye)),2.);
      vec3 r=reflect(-eye,n);
      float reflection=exp(-pow((r.x+r.y*.40+.26)*4.4,2.))*smoothstep(-.64,.44,r.y);
      vec3 color=phosphor*edge*lines+vec3(.007,.018,.017)+vec3(.50,.67,.62)*(reflection*.072+grazing*.087);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  let screen=null;
  body.scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.name==='CRT_Live_Surface'||o.name==='CRT Live Surface')screen=o;
    const materials=Array.isArray(o.material)?o.material:[o.material];
    for(const mat of materials){
      if(mat.name==='Bondi tinted polycarbonate'){
        mat.transmission=.47;mat.roughness=.24;mat.thickness=.085;
        mat.attenuationColor.set(0x5cd5df);mat.attenuationDistance=.36;
        mat.envMapIntensity=.80;
      }
    }
  });
  if(!screen)throw new Error('CRT screen mesh missing');
  screen.material=glassMaterial;
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;
  const ctx=shadowCanvas.getContext('2d');const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(19,43,35,.36)');gradient.addColorStop(.5,'rgba(19,43,35,.16)');gradient.addColorStop(1,'rgba(19,43,35,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(2.78,.40),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
  shadow.position.set(.04,-1.01,.10);scene.add(shadow);
  const m={p:0};
  const scrollEnd=()=>Math.max(1,document.scrollingElement.scrollHeight-innerHeight);
  const scrollRotation=createScrollRotation(scrollEnd());
  function syncRotationRange(){
    const end=scrollEnd();
    if(end===scrollRotation.end)return;
    scrollRotation.rebase(scrollY,end,scrollRotation.phaseAt(scrollY));
  }
  const framing={contact:0};
  const finalRest=new T.Euler(-.085,.27,0);
  // Cache the actual neutral-pose vertices so the landing clears the silhouette,
  // rather than reserving space for the empty corners of a bounding box.
  body.scene.updateWorldMatrix(true,true);
  const neutralPoints=[];
  const fromWorld=new T.Matrix4().copy(mac.matrixWorld).invert();
  const vertex=new T.Vector3();
  body.scene.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const toMac=new T.Matrix4().multiplyMatrices(fromWorld,mesh.matrixWorld);
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(toMac).applyEuler(finalRest);
      neutralPoints.push(vertex.x,vertex.y+.035,vertex.z);
    }
  });
  const silhouette=new Float32Array(neutralPoints);
  let finalLift=0, liftPixels=0, glowPosition="";
  function measureLanding(){
    const onlineHeight=model.clientHeight;
    if(!onlineHeight||thumb)return;
    const pageEnd=Math.max(0,document.documentElement.scrollHeight-innerHeight);
    const linkTop=callLink.getBoundingClientRect().top+scrollY-pageEnd;
    // Account for the spring overshoot while keeping the Mac fully in frame.
    const desiredBottom=linkTop-17;
    const stageTop=Math.min(0,stage.getBoundingClientRect().bottom+scrollY-pageEnd-onlineHeight);
    camera.updateMatrixWorld();
    const pv=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
    const lower=1-2*(desiredBottom-stageTop)/onlineHeight;
    const upper=1-2*(12-stageTop)/onlineHeight;
    let required=0,room=Infinity;
    for(let i=0;i<silhouette.length;i+=3){
      const x=silhouette[i],y=silhouette[i+1],z=silhouette[i+2];
      const clipY=pv[1]*x+pv[5]*y+pv[9]*z+pv[13];
      const clipW=pv[3]*x+pv[7]*y+pv[11]*z+pv[15];
      required=Math.max(required,(lower*clipW-clipY)/(pv[5]-lower*pv[7]));
      room=Math.min(room,(upper*clipW-clipY)/(pv[5]-upper*pv[7]));
    }
    finalLift=Math.max(0,Math.min(required,room));
    liftPixels=(onlineHeight-document.querySelector('.mast').offsetHeight)*finalLift/(2*baseDistance*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
  }
  let stageWidth=1,stageHeight=1,navInset=0;
  const narrow=()=>stageWidth<651;
  let paused=false, modelVisible=true, last=0, logoTime=0, raf, baseDistance=5;
  const handoffDuration=140;
  let handoffUntil=0;
  let pointer=null, heroTop=0, heroLeft=0;
  const projected=new T.Vector3();
  const updateHeroBounds=()=>{
    const box=model.getBoundingClientRect();
    heroTop=box.top;heroLeft=box.left;
  };
  function updateAim(dt,spin){
    let yaw=0,pitch=0;
    if(pointer&&finePointer.matches&&modelVisible){
      projected.copy(aim.position).project(camera);
      const width=stageWidth,height=stageHeight;
      const centerX=heroLeft+(1+projected.x)*width/2;
      const centerY=heroTop+(1-projected.y)*height/2;
      // Cover the surrounding space, not only the Mac silhouette. The outer band
      // hands the pose back to the scroll animation without a hard edge.
      const dx=(pointer.x-centerX)/Math.min(850,width*.52);
      const dy=(pointer.y-centerY)/Math.min(680,height*.72);
      const radial=1-T.MathUtils.smoothstep(Math.hypot(dx,dy),.72,1.2);
      const edgeX=Math.min(pointer.x,innerWidth-pointer.x)/Math.max(1,innerWidth);
      const edgeY=Math.min(pointer.y,innerHeight-pointer.y)/Math.max(1,innerHeight);
      const edge=T.MathUtils.smoothstep(edgeX,0,.105)*T.MathUtils.smoothstep(edgeY,0,.095);
      const strength=radial*edge*(1-.68*Math.sin(Math.PI*spin));
      // Positive yaw faces right and positive pitch faces down from this camera.
      // Reverse both offsets so the Mac leans away, keeping the existing falloff.
      yaw=-dx*.53*strength/(1+.28*Math.abs(dx));
      pitch=-dy*.43*strength/(1+.28*Math.abs(dy));
    }
    const response=(Math.abs(yaw)+Math.abs(pitch))>.001?15:12;
    aim.rotation.y=T.MathUtils.damp(aim.rotation.y,yaw,response,dt);
    aim.rotation.x=T.MathUtils.damp(aim.rotation.x,pitch,response,dt);
    if(yaw===0&&Math.abs(aim.rotation.y)<.0005)aim.rotation.y=0;
    if(pitch===0&&Math.abs(aim.rotation.x)<.0005)aim.rotation.x=0;
  }
  let scrollAt=-Infinity,renderDpr=0,slow=false,lateFrames=0,frameSamples=0;
  let lastMotion=false,lastServicesMotion=false,lastFold=false,servicesVisible=false,crtElapsed=Infinity,lastModelProgress=-1;
  if(services){
    new IntersectionObserver(([entry])=>{servicesVisible=entry.isIntersecting;}).observe(services);
  }
  const phoneIsFolding=()=>services?.dataset.phoneFolding==='true';
  const setResolution=(moving,force=false)=>{
    const folding=isMobile()&&phoneIsFolding();
    // A drawing-buffer resize reallocates the drawing and transmission targets.
    // Keep the current buffer through an accordion handoff unless the viewport resized.
    if(holdRenderBuffer({folding,force,currentRatio:renderDpr}))return;
    renderer.transmissionResolutionScale=isMobile()?.4:.5;
    const ratio=renderRatio({width:stageWidth,height:stageHeight,dpr:devicePixelRatio,
      mobile:isMobile(),moving,slow,servicesVisible});
    if(!force&&Math.abs(ratio-renderDpr)<.01)return;
    renderDpr=ratio;
    renderer.setDrawingBufferSize(stageWidth,stageHeight,ratio);
    model.dataset.renderRatio=ratio.toFixed(2);
  };
  function resize(){
    const w=stageWidth=Math.max(1,model.clientWidth);
    const h=stageHeight=Math.max(1,model.clientHeight);
    const inset=navInset=document.querySelector('.mast').offsetHeight;
    setResolution(lastMotion,true);
    const opticalHeight=h-inset;
    camera.setViewOffset(w,opticalHeight,0,-inset,w,h);
    const target=Math.max(1.0,(narrow()?1.20:1.43)/Math.max(.4,camera.aspect));
    baseDistance=(narrow()?4.78:4.63)*target;
    camera.position.set(0,0,baseDistance);
    camera.lookAt(0,-.06,0);camera.updateProjectionMatrix();
    updateHeroBounds();
    measureLanding();
    if(paused||thumb) render(0);
  }
  function render(dt,aimDt=dt,holdPose=false){
    const p=holdPose?0:m.p;
    // Faster through the broadside, slower at both ends, and always reversible.
    // This symmetric curve keeps the settled 0° / 180° / 360° landmarks exact.
    const spin=p-.74*Math.sin(Math.PI*2*p)/(Math.PI*2);
    const lift=Math.sin(Math.PI*spin);
    const sweep=Math.sin(Math.PI*2*spin);
    const bank=lift*(-.17+.22*Math.sin(Math.PI*2*spin+.64));
    const yaw=.27+.20*sweep+.14*lift*lift;
    mac.rotation.set(-.085+Math.PI*2*spin,yaw,bank);
    camera.position.z=baseDistance;
    const landing=holdPose?0:finalLift*framing.contact;
    const driftX=lift*(.12+.22*sweep);
    const driftY=.115*lift*lift;
    // Camera distance and scale do not change; the Mac follows a shallow arc.
    aim.position.set(driftX,.035+landing+driftY,0);
    const inset=navInset;
    const fullHeight=stageHeight;
    const pixelsPerUnit=(fullHeight-inset)/(2*baseDistance*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    const haloY=49+inset/fullHeight*51-(liftPixels*framing.contact+pixelsPerUnit*driftY)/fullHeight*100;
    const haloX=51+pixelsPerUnit*driftX/stageWidth*100;
    const glow=`${haloX.toFixed(2)}% ${haloY.toFixed(2)}%`;
    if(glow!==glowPosition){model.style.setProperty('--glow-center',glow);glowPosition=glow;}
    camera.updateMatrixWorld();
    if(!holdPose)updateAim(aimDt,spin);
    shadow.position.set(.04+driftX,-1.01+landing+.40*driftY,.10);
    shadow.material.opacity=1-.35*lift;
    logoTime+=dt;
    logoPivot.rotation.y=thumb?-.18:Math.sin(logoTime*.9)*.67;
    logoPivot.rotation.x=thumb?.08:Math.min(1,logoTime/.20)*Math.cos(logoTime*.65)*.13;
    crtElapsed+=aimDt;
    // Give the main scroll-linked render priority. The small CRT scene only
    // needs to update when visible, at a lower cadence on a phone.
    if(!isMobile()||thumb||(Math.cos(Math.PI*2*spin)>.06&&crtElapsed>=1/30)){
      renderer.setRenderTarget(rt);
      renderer.render(logoScene,logoCamera);
      renderer.setRenderTarget(null);
      crtElapsed=0;
    }
    renderer.render(scene,camera);
    model.dataset.progress=p.toFixed(3);model.dataset.flip=String(mac.rotation.x);
    model.dataset.logoAngle=logoPivot.rotation.y.toFixed(3);
    model.dataset.framing=`${camera.position.z.toFixed(3)}:${aim.scale.x}`;
    model.dataset.aimYaw=aim.rotation.y.toFixed(4);
    model.dataset.aimPitch=aim.rotation.x.toFixed(4);
    model.dataset.bank=bank.toFixed(4);
    model.dataset.driftX=driftX.toFixed(4);
  }
  function frame(t){
    const dt=last?Math.min((t-last)/1000,.10):0;last=t;
    if(t<handoffUntil&&scrollY<=1&&!document.hidden){
      render(0,0,true);
    }else if(!paused&&modelVisible&&!document.hidden){
      const target=scrollRotation.phaseAt(scrollY);
      m.p=Math.abs(target-m.p)<.0001?target:T.MathUtils.damp(m.p,target,11,dt);
      if(isMobile()){
        const folding=phoneIsFolding();
        const moving=folding||t-scrollAt<SCROLL_SETTLE_MS||Math.abs(lastModelProgress-m.p)>.0005;
        const servicesMotion=moving&&servicesVisible;
        if(moving!==lastMotion||servicesMotion!==lastServicesMotion||folding!==lastFold){
          lastMotion=moving;lastFold=folding;
          lastServicesMotion=servicesMotion;
          setResolution(moving);
          frameSamples=lateFrames=0;
        }else if(moving&&!folding&&!slow&&dt>0){
          lateFrames+=Number(dt>.024);
          if(++frameSamples>=28){
            if(lateFrames/frameSamples>.48){slow=true;setResolution(true);}
            frameSamples=lateFrames=0;
          }
        }
        lastModelProgress=m.p;
      }
      render(isMobile()?dt:Math.min(dt,.045),dt);
    }
    raf=requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(model);
  const visibility=new IntersectionObserver(([entry])=>{
    modelVisible=entry.isIntersecting;
    if(!modelVisible)pointer=null;
  });
  visibility.observe(model);
  if(thumb){const pose=Number(modes.get('thumb'));m.p=Number.isFinite(pose)?gsap.utils.clamp(0,1,pose):0;}
  resize();
  if(thumb){render(0);model.dataset.ready='true';return;}
  render(0,0,true);
  const clearPointer=()=>{pointer=null;};
  const trackPointer=event=>{
    if(event.pointerType==='touch'||!finePointer.matches){clearPointer();return;}
    if(!pointer)updateHeroBounds();
    pointer={x:event.clientX,y:event.clientY};
  };
  // Track the viewport, not a hover target whose children move under the pointer.
  const pointerListeners=new AbortController();
  const eventOptions={passive:true,signal:pointerListeners.signal};
  addEventListener('pointermove',trackPointer,eventOptions);
  addEventListener('pointerover',trackPointer,eventOptions);
  addEventListener('pointerout',event=>{if(!event.relatedTarget)clearPointer();},eventOptions);
  document.documentElement.addEventListener('pointerleave',clearPointer,eventOptions);
  addEventListener('pointercancel',clearPointer,eventOptions);
  addEventListener('dragstart',clearPointer,eventOptions);
  finePointer.addEventListener('change',clearPointer,eventOptions);
  addEventListener('blur',clearPointer,eventOptions);
  addEventListener('scroll',()=>{
    scrollAt=performance.now();
    if(pointer&&finePointer.matches)updateHeroBounds();
  },{passive:true,signal:pointerListeners.signal});
  phone.addEventListener('change',()=>{
    lastMotion=slow=false;
    frameSamples=lateFrames=0;
    resize();
  },eventOptions);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPointer();});
  document.fonts.ready.then(measureLanding);
  captureRotationLayout=()=>{
    const phase=scrollRotation.phaseAt(scrollY);
    return ()=>scrollRotation.rebase(scrollY,scrollEnd(),phase);
  };
  ScrollTrigger.addEventListener('refresh',syncRotationRange);
  syncRotationRange();
  m.p=scrollRotation.phaseAt(scrollY);
  const contactFraming=gsap.to(framing,{
    contact:1,ease:'power1.inOut',
    scrollTrigger:{trigger:contact,start:'top bottom',end:'top 38%',scrub:true}
  });
  const motionTweens=[contactFraming];
  function updatePause(value){
    paused=value;
    if(value){
      clearPointer();
      for(const tween of motionTweens){tween.scrollTrigger.disable(false);tween.pause();}
    }else{
      for(const tween of motionTweens)tween.scrollTrigger.enable(false);
      ScrollTrigger.refresh();
    }
  }
  const stopSyncingPause=motion?.subscribe(updatePause);
  if(motion?.paused)updatePause(true);
  canvas.addEventListener('webglcontextlost',()=>{
    for(const tween of motionTweens){tween.scrollTrigger.kill();tween.kill();}
    ScrollTrigger.removeEventListener('refresh',syncRotationRange);
    captureRotationLayout=()=>null;
    pointerListeners.abort();stopSyncingPause?.();
    visibility.disconnect();cancelAnimationFrame(raf);
    model.dataset.ready='false';document.body.classList.add('static');
  });
  // The first draw compiles the shaders with the still in place. On the
  // next frame, draw again before lifting the still off the live canvas.
  raf=requestAnimationFrame(t=>{
    if(context.isContextLost())return;
    const atHero=scrollY<=1;
    render(0,0,atHero);
    handoffUntil=atHero?t+handoffDuration:0;
    model.style.setProperty('--poster-fade',`${atHero?handoffDuration:0}ms`);
    model.dataset.ready='true';
    raf=requestAnimationFrame(frame);
  });
}
