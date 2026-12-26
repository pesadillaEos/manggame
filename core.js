'use strict';
const Roulette=(()=>{
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const pool=new Map(),last=new Map();
 function draw(heroes,roles,old=[],slot=-1){
  const out=slot<0?[]:old.slice(),used=new Set(out.filter((_,i)=>i!==slot).map(h=>h.id));
  const order=slot<0?roles.map((_,i)=>i).sort((a,b)=>(roles[a]==='any')-(roles[b]==='any')):[slot];
  for(const i of order){
   let h=pick(heroes.filter(x=>(roles[i]==='any'||roles[i]===x.role)&&!used.has(x.id)));
   if(!h)throw Error('해당 역할의 영웅이 부족해요. 영웅 명단을 확인하세요.');
   out[i]=h;used.add(h.id);
  }
  return out;
 }
 function voice(id,tracks){
  const weights={common:70,special:25,rare:5};
  const all=Object.keys(weights).flatMap(k=>tracks?.[k]||[]);
  if(!all.length)return;
  let played=pool.get(id)||new Set();
  if(all.every(src=>played.has(src)))played=new Set();
  const choices=Object.entries(weights).map(([k,w])=>({w,k,items:(tracks[k]||[]).filter(s=>!played.has(s)&&(played.size||all.length===1||last.get(id)!==s))})).filter(g=>g.items.length);
  let n=Math.random()*choices.reduce((sum,g)=>sum+g.w,0);
  const group=choices.find(g=>(n-=g.w)<0)||choices.at(-1);
  return {src:pick(group.items),tier:group.k};
 }
 function remember(id,src){
   let played=pool.get(id)||new Set();
   if(played.has(src))played.clear();
   played.add(src);last.set(id,src);pool.set(id,played);
 }
 return {draw,voice,remember};
})();
if(typeof module==='object')module.exports=Roulette;
