export const clamp = (v,min,max)=>Math.min(max,Math.max(min,v));
export const smooth = t=>{t=clamp(t,0,1);return t*t*(3-2*t)};

// Sample real spreads in order. The launch intervals compress through the
// middle of the stack, then open up again before the last sheet lands.
export function sequence(from,to) {
  const distance = Math.abs(to-from);
  if (!distance) return [];
  const count = distance<=3 ? distance : distance===4 ? 3 :
    distance<=15 ? Math.min(6,4+Math.floor((distance-5)/4)) :
    Math.min(9,6+Math.floor((distance-16)/7));
  const end = count===1 ? 685 : count<=3 ? 760+count*98 :
    count<=6 ? 760+count*119 : 850+count*111;
  const span = count===1 ? end : count<=3 ? 628 : 592;
  const sample = n=>from+Math.round((to-from)*n/count);
  return Array.from({length:count},(_,k)=>{
    const u=k/(count-1||1), launch=u+.042*Math.sin(2*Math.PI*u);
    const speed = k===count-1 ? 1 : .92+.08*Math.cos(u*2*Math.PI);
    return {from:sample(k),to:sample(k+1),start:(end-span)*launch,
      duration:span*speed,flex:1+.065*Math.sin(k*2.4)};
  });
}

// Integrate unit tangents from the sewn edge to the free edge. The flexible
// outer part lifts first. A travelling bend unfolds as the tip loses height.
// The small transverse displacement tilts the fore edge during release.
export function sheetGeometry(progress,width,segments,flex=1) {
  const p=clamp(progress,0,1),bend=Math.PI*p,air=Math.sin(bend);
  const size=width/segments,crease=.89-.78*p,parts=[];
  let x=0,z=0,y=0;
  for(let j=0;j<segments;j++){
    const u=(j+.5)/segments;
    const curl=(u-.5)*.94+.54*(Math.tanh((u-crease)*4.3)-Math.tanh((.5-crease)*4.3));
    const angle=clamp(bend+air*curl*flex,0,Math.PI);
    const slope=air*u*(.058-.081*p)*flex;
    const glint=Math.exp(-((u-crease)**2)/.036);
    const light=1-.31*Math.sin(angle)+air*(.25*glint-.09*(1-u));
    parts.push({x,y,z,angle,slope,width:size,offset:j*size,light});
    x+=Math.cos(angle)*size;z+=Math.sin(angle)*size;y+=slope*size;
  }
  return parts;
}
export function progressAt(time) {
  const t=clamp(time,0,1);
  // Soft contact, then a short diminishing lift of the unbound edge.
  if(t<.92)return smooth(t/.92);
  const u=(t-.92)/.08;
  return 1-.004*Math.sin(Math.PI*u)**2;
}
