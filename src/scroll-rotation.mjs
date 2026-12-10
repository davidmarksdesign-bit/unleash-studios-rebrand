const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

// A disclosure transition can change scrollY and the page end together.
// Map the new scroll coordinate to the same phase; actual motion on either
// side still has a smooth, monotonic path to a front-facing endpoint.
export function createScrollRotation(initialEnd){
  let end=Math.max(1,initialEnd),anchorY=0,anchorPhase=0;
  function phaseAt(position){
    const y=clamp(position,0,end);
    if(y<=0)return 0;
    if(y>=end)return 1;
    if(y<=anchorY)return y/anchorY*anchorPhase;
    return anchorPhase+(y-anchorY)/(end-anchorY)*(1-anchorPhase);
  }
  function rebase(position,nextEnd,phase){
    end=Math.max(1,nextEnd);
    anchorY=clamp(position,0,end);
    anchorPhase=anchorY===0?0:anchorY===end?1:clamp(phase,0,1);
  }
  return {phaseAt,rebase,get end(){return end;}};
}
