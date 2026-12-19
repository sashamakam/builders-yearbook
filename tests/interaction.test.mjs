import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sequence,sheetGeometry,progressAt} from '../public/paper-motion.mjs';
import {wheelPixels,wheelIntent,canScroll} from '../public/gestures.mjs';

test('Adjacent, short, medium and distant trips release ordered overlapping leaves and land exactly once',()=>{
  for(const [a,b] of [[0,1],[2,0],[0,3],[4,0],[5,0],[1,10],[15,0],[0,16],[0,33],[40,0],[5,39]]){
    const steps=sequence(a,b),d=Math.abs(a-b);
    const [min,max,low,high]=d===1?[1,1,550,750]:d<=4?[2,3,800,1100]:d<=15?[4,6,1100,1500]:[6,9,1400,1900];
    assert.ok(steps.length>=min&&steps.length<=max);
    const final=steps.at(-1),time=final.start+final.duration;
    assert.equal(final.to,b);
    assert.ok(time>=low&&time<=high);
    for(const [i,s] of steps.entries()){
      const prev=steps[i-1];
      assert.equal(s.from,prev?.to??a);
      assert.equal(Math.sign(s.to-s.from),Math.sign(b-a));
      if(prev){
        assert.ok(s.start>prev.start&&s.start<prev.start+prev.duration);
        assert.ok(s.start+s.duration>prev.start+prev.duration);
      }
      const arc=sheetGeometry(progressAt(.43),500,18,s.flex);
      assert.ok(arc.at(-1).y>0&&arc.at(-1).z>340);
    }
  }
  assert.deepEqual(sequence(3,3),[]);
});
test('Pixels, lines, pages and diagonal input are normalized on the dominant axis',()=>{
  assert.deepEqual(wheelPixels({deltaX:2,deltaY:-3,deltaMode:1},900),{horizontal:false,delta:-48});
  assert.deepEqual(wheelPixels({deltaX:1,deltaY:.25,deltaMode:2},900),{horizontal:true,delta:900});
  assert.equal(wheelPixels({deltaX:0,deltaY:1.5},900).delta,1.5);
});
test('Fine deltas accumulate, recoil is filtered and a fresh direction or gesture responds',()=>{
  const w=wheelIntent();
  const series=[...Array(9).fill(1.5),24,38,30,24,17,12,9,6,5,3,2,1,.5,-.3,-.5,-4,-9];
  assert.deepEqual(series.map((x,i)=>w.push(x,i*15)).filter(Boolean),[1,-1]);
  assert.equal(w.push(-90,925),-1);
  assert.equal(w.push(-2,965),0);
  assert.equal(w.push(-3,1000),0);
  assert.equal(w.push(-45,1060),-1);
});
test('A continuous photographic scroll repeats at a bounded speed without repeating on momentum',()=>{
 const w=wheelIntent({repeat:true});
 const burst=Array.from({length:60},(_,i)=>w.push(6,i*16)).filter(Boolean);
 assert.deepEqual(burst,[1,1,1]);
 const tail=Array.from({length:75},(_,i)=>w.push(40*Math.exp(-i/15),1600+i*16)).filter(Boolean);
 assert.deepEqual(tail,[1]);
});
test('The next gesture owns a text boundary, never the residual motion that reached it',()=>{
 const w=wheelIntent(),panel={scrollTop:0,scrollHeight:960,clientHeight:645};
 assert.equal(canScroll(panel,-1),false);
 assert.equal(w.push(105,0,canScroll(panel,1)),0);
 panel.scrollTop=314.6;
 assert.equal(canScroll(panel,1),false);
 assert.equal(w.push(35,34,canScroll(panel,1)),0);
 assert.equal(w.push(20,260,canScroll(panel,1)),1);
 assert.equal(w.push(-120,392,canScroll(panel,-1)),0);
 panel.scrollTop=0;
 assert.equal(w.push(-40,420,canScroll(panel,-1)),0);
 assert.equal(w.push(-36,700,canScroll(panel,-1)),-1);
});

test('Memories moves every photograph once and leaves the admin catalogue unchanged',async t=>{
 globalThis.matchMedia=()=>({matches:false});
 t.after(()=>{delete globalThis.matchMedia});
 const {shuffledPhotos}=await import('../public/memory.js');
 for(const size of [0,1,2,3,36,100]){
  const catalogue=Object.freeze(Array.from({length:size},(_,id)=>({id})));
  const view=shuffledPhotos(catalogue);
  assert.notEqual(view,catalogue);
  assert.equal(view.length,size);
  assert.deepEqual(new Set(view),new Set(catalogue));
  if(size>1)assert.ok(view.every((photo,i)=>photo!==catalogue[i]));
 }
});

test('Sustained scrolling advances the gallery sooner and leaves the reader at one turn',()=>{
 const sustained=w=>Array.from({length:21},(_,i)=>w.push(15,i*20)).filter(Boolean);
 assert.deepEqual(sustained(wheelIntent({repeat:true})),[1,1]);
 assert.deepEqual(sustained(wheelIntent()),[1]);
});
