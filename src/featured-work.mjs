// Scale the visual inside a fixed frame. No card heights or scroll offsets
// change, and the project links exist even when motion is disabled.
export function mountFeaturedWork(section,{gsap,motion,reduced=false}={}){
  if(!section||!gsap||reduced)return;
  const media=gsap.matchMedia();
  media.add('(max-width: 650px)',()=>{
    const visuals=[...section.querySelectorAll('[data-work-visual]')];
    let tweens=[];
    function sync(paused){
      tweens.forEach(tween=>tween.revert());
      tweens=[];
      if(paused)return;
      tweens=visuals.map((visual,index)=>gsap.fromTo(visual,
        {scale:index===0?.88:.76},
        {scale:1,ease:'none',scrollTrigger:{
          trigger:visual.parentElement,start:'top 96%',end:'center 52%',scrub:.22
        }}));
    }
    const unsubscribe=motion?.subscribe(sync);
    sync(!!motion?.paused);
    return ()=>{
      unsubscribe?.();
      tweens.forEach(tween=>tween.revert());
      tweens=[];
    };
  });
  return ()=>media.revert();
}
