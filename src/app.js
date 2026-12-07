import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
const marqueeSpeed=100; // CSS pixels/sec, matching the Happy Lemon desktop headline.
const projects=document.querySelector('.project-band>div');
const modes=new URLSearchParams(location.search);
const thumb=modes.has('thumb');

if (reduced.matches && !thumb) document.body.classList.add('static');
else start().catch(error=>{
  console.warn('Using the static iMac poster:',error.message);
  document.body.classList.add('static');
  model.dataset.ready='false';
});

async function start(){
  const canvas=document.createElement('canvas');
  const lightProfile=matchMedia('(max-width: 650px), (hover: none) and (pointer: coarse)').matches;
  const antialias=!lightProfile;
  const context=canvas.getContext('webgl2',{alpha:true,antialias,preserveDrawingBuffer:thumb});
  if(!context) throw new Error('WebGL 2 unavailable');
  model.append(canvas);
  if(lightProfile)model.dataset.profile='phone';
  // Start both transfers before generating the GPU environment; the poster stays visible.
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [body,logo]=await Promise.all([loader.loadAsync('assets/imac.glb'),loader.loadAsync('assets/logo.glb')]);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias,premultipliedAlpha:true,preserveDrawingBuffer:thumb});
  renderer.setClearColor(0,0);
  renderer.transmissionResolutionScale=lightProfile?.36:.5;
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
  const environment=generator.fromScene(room,.05,.1,100,{size:lightProfile?128:256});
  scene.environment=environment.texture;scene.environmentIntensity=.38;room.dispose();generator.dispose();

  const logoScene=new T.Scene();logoScene.background=new T.Color(0x061915);
  const logoCamera=new T.PerspectiveCamera(30,512/360,.1,20);
  logoCamera.position.z=4.55;
  logoScene.add(new T.HemisphereLight(0xb6fff0,0x43725b,2.3));
  const screenKey=new T.DirectionalLight(0xc9ffdc,2.5);screenKey.position.set(2,2,3);logoScene.add(screenKey);
  const rt=new T.WebGLRenderTarget(lightProfile?256:512,lightProfile?180:360,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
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
        if(lightProfile){
          // Tinted translucency without Three's extra scene capture for refraction.
          mat.transmission=0;
          mat.color.set(0x2d8ea3);
          mat.transparent=true;mat.opacity=.75;mat.depthWrite=false;
          mat.side=T.FrontSide;mat.forceSinglePass=true;
          mat.roughness=.28;mat.envMapIntensity=.78;
        }else{
          mat.transmission=.47;mat.roughness=.24;mat.thickness=.085;
          mat.attenuationColor.set(0x5cd5df);mat.attenuationDistance=.36;
          mat.envMapIntensity=.80;
        }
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
  let paused=false, heroVisible=true, modelVisible=true, last=0, logoTime=0, raf, baseDistance=5;
  let pointer=null, heroTop=0, heroLeft=0, marquee=null, duration=0;
  const projected=new T.Vector3();
  function syncMarquee(){
    if(!marquee)return;
    if(paused||!heroVisible||document.hidden)marquee.pause();
    else marquee.play();
  }
  function buildMarquee(){
    if(thumb)return;
    const tile=word.firstElementChild;
    const width=tile.getBoundingClientRect().width;
    if(!width)return;
    const tileCount=Math.ceil(hero.clientWidth/width)+2;
    while(word.children.length<tileCount)word.append(tile.cloneNode(true));
    while(word.children.length>tileCount)word.lastElementChild.remove();
    const phase=marquee&&duration?(Number(marquee.currentTime)||0)%duration/duration:.07*hero.clientWidth/width;
    marquee?.cancel();
    // Slower on phone so the moving typography does not outrun the smaller viewport.
    const speed=Math.min(marqueeSpeed,Math.max(55,hero.clientWidth*.16));
    duration=width/speed*1000;
    marquee=word.animate(
      [{transform:'translateX(0)'},{transform:`translateX(-${width}px)`}],
      {duration,iterations:Infinity,easing:'linear'}
    );
    marquee.currentTime=phase*duration;
    syncMarquee();
  }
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
      yaw=dx*.53*strength/(1+.28*Math.abs(dx));
      pitch=dy*.43*strength/(1+.28*Math.abs(dy));
    }
    const response=(Math.abs(yaw)+Math.abs(pitch))>.001?15:12;
    aim.rotation.y=T.MathUtils.damp(aim.rotation.y,yaw,response,dt);
    aim.rotation.x=T.MathUtils.damp(aim.rotation.x,pitch,response,dt);
    if(yaw===0&&Math.abs(aim.rotation.y)<.0005)aim.rotation.y=0;
    if(pitch===0&&Math.abs(aim.rotation.x)<.0005)aim.rotation.x=0;
  }
  let crtElapsed=Infinity;
  function resize(){
    const w=stageWidth=model.clientWidth,h=stageHeight=model.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,lightProfile?1:1.7));
    renderer.setSize(w,h,false);
    const inset=navInset=document.querySelector('.mast').offsetHeight;
    const opticalHeight=h-inset;
    camera.setViewOffset(w,opticalHeight,0,-inset,w,h);
    const target=Math.max(1.0,(narrow()?1.20:1.43)/Math.max(.4,camera.aspect));
    baseDistance=(narrow()?4.78:4.63)*target;
    camera.position.set(0,0,baseDistance);
    camera.lookAt(0,-.06,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    updateHeroBounds();
    measureLanding();
    buildMarquee();
    if(paused||thumb) render(0);
  }
  function render(dt,aimDt=dt){
    const p=m.p;
    // Faster through the broadside, slower at both ends, and always reversible.
    // This symmetric curve keeps the settled 0° / 180° / 360° landmarks exact.
    const spin=p-.74*Math.sin(Math.PI*2*p)/(Math.PI*2);
    const lift=Math.sin(Math.PI*spin);
    const sweep=Math.sin(Math.PI*2*spin);
    const bank=lift*(-.17+.22*Math.sin(Math.PI*2*spin+.64));
    const yaw=.27+.20*sweep+.14*lift*lift;
    mac.rotation.set(-.085+Math.PI*2*spin,yaw,bank);
    const landing=finalLift*framing.contact;
    const driftX=lift*(.12+.22*sweep);
    const driftY=.115*lift*lift;
    // Camera distance and scale do not change; the Mac follows a shallow arc.
    aim.position.set(driftX,.035+landing+driftY,0);
    const inset=navInset;
    const fullHeight=Math.max(1,stageHeight);
    const pixelsPerUnit=(fullHeight-inset)/(2*baseDistance*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    const haloY=49+inset/fullHeight*51-(liftPixels*framing.contact+pixelsPerUnit*driftY)/fullHeight*100;
    const haloX=51+pixelsPerUnit*driftX/Math.max(1,stageWidth)*100;
    if(lightProfile){
      const glow=`${(haloX-51).toFixed(2)}%,${(haloY-54).toFixed(2)}%,0`;
      if(glow!==glowPosition){
        model.style.setProperty('--phone-glow-shift',`translate3d(${glow})`);
        glowPosition=glow;
      }
    }else{
      const glow=`${haloX.toFixed(2)}% ${haloY.toFixed(2)}%`;
      if(glow!==glowPosition){model.style.setProperty('--glow-center',glow);glowPosition=glow;}
    }
    updateAim(aimDt,spin);
    shadow.position.set(.04+driftX,-1.01+landing+.40*driftY,.10);
    shadow.material.opacity=1-.35*lift;
    logoTime+=dt;
    logoPivot.rotation.y=thumb?-.18:Math.sin(logoTime*.9)*.67;
    logoPivot.rotation.x=thumb?.08:Math.cos(logoTime*.65)*.13;
    crtElapsed+=aimDt;
    if(!lightProfile||crtElapsed>=1/25||thumb){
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
  let lastMotion=-1,lastContact=-1;
  function frame(t){
    const elapsed=last?(t-last)/1000:1;
    const moving=Math.abs(m.p-lastMotion)>.000001||Math.abs(framing.contact-lastContact)>.000001;
    // While turning, render every available browser frame. Only idle CRT motion is capped.
    if(!paused&&modelVisible&&!document.hidden&&(!lightProfile||moving||elapsed>=1/28)){
      const dt=Math.min(elapsed,.10);
      last=t;lastMotion=m.p;lastContact=framing.contact;render(Math.min(dt,.075),dt);
    }else if(paused||!modelVisible||document.hidden)last=t;
    raf=requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(model);
  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===hero){
        heroVisible=entry.isIntersecting;
        hero.dataset.controlVisible=String(entry.intersectionRatio>.18);
      }
      else {
        modelVisible=entry.isIntersecting;
        if(!modelVisible)pointer=null;
      }
    }
    syncMarquee();
  },{threshold:[0,.18]});
  visibility.observe(hero);
  visibility.observe(model);
  if(thumb){const pose=Number(modes.get('thumb'));m.p=Number.isFinite(pose)?gsap.utils.clamp(0,1,pose):0;}
  resize();render(0);
  model.dataset.ready='true';
  if(thumb)return;
  pauseButton.hidden=false;
  const clearPointer=()=>{pointer=null;};
  const trackPointer=event=>{
    if(event.pointerType==='touch'||!finePointer.matches){clearPointer();return;}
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
  addEventListener('scroll',updateHeroBounds,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPointer();syncMarquee();});
  document.fonts.ready.then(()=>{measureLanding();buildMarquee();});
  const flip=gsap.to(m,{p:1,ease:'none',scrollTrigger:{start:0,end:'max',scrub:.34}});
  const projectsDrift=gsap.to(projects,{x:'+=29vw',ease:'none',
    scrollTrigger:{trigger:contact,start:0,end:'top 40%',scrub:true,invalidateOnRefresh:true}});
  const callTheme={progress:0};
  const paintCall=()=>{
    const blend=callTheme.progress;
    document.body.style.setProperty('--page-mint',`${blend*100}%`);
    document.body.style.setProperty('--mint-opacity',String(blend));
    document.body.dataset.scrollTheme=blend.toFixed(3);
  };
  // Scroll chooses the target palette. Time, not scroll distance, completes the fade.
  const contactShift=gsap.to(callTheme,{
    progress:1,duration:.96,ease:'sine.inOut',paused:true,onUpdate:paintCall
  });
  const syncTheme=trigger=>{
    if(paused)return;
    if(scrollY>=trigger.start)contactShift.play();
    else contactShift.reverse();
  };
  const themeTrigger=ScrollTrigger.create({
    trigger:contact,start:'top 30%',end:()=>ScrollTrigger.maxScroll(window)+1,
    onEnter:syncTheme,onLeaveBack:syncTheme,onRefresh:syncTheme
  });
  paintCall();
  const contactFraming=gsap.to(framing,{
    contact:1,ease:'power1.inOut',
    scrollTrigger:{trigger:contact,start:'top bottom',end:'top 38%',scrub:true}
  });
  const motionTweens=[flip,projectsDrift,contactFraming];
  function updatePause(value){
    paused=value;pauseButton.setAttribute('aria-pressed',String(value));pauseButton.title=value?'Resume motion':'Pause motion';
    syncMarquee();
    if(value){
      clearPointer();
      for(const tween of motionTweens){tween.scrollTrigger.disable(false);tween.pause();}
      themeTrigger.disable(false);contactShift.pause();
    }else{
      for(const tween of motionTweens)tween.scrollTrigger.enable(false);
      themeTrigger.enable(false);
      ScrollTrigger.refresh();
    }
  }
  pauseButton.addEventListener('click',()=>updatePause(!paused));
  reduced.addEventListener('change',()=>location.reload());
  canvas.addEventListener('webglcontextlost',()=>{
    for(const tween of motionTweens){tween.scrollTrigger.kill();tween.kill();}
    themeTrigger.kill();contactShift.kill();
    pointerListeners.abort();
    delete document.body.dataset.scrollTheme;document.body.style.removeProperty('--page-mint');document.body.style.removeProperty('--mint-opacity');visibility.disconnect();marquee?.cancel();cancelAnimationFrame(raf);
    model.dataset.ready='false';pauseButton.hidden=true;document.body.classList.add('static');
  });
  raf=requestAnimationFrame(frame);
}
