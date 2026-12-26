'use strict';
const roles={tank:'돌격',damage:'공격',support:'지원',any:'랜덤'};
const machine=$('machine'),board=$('board');
const baseHeroes=new Map(window.HEROES.map(h=>[h.id,h]));
let webChanges=new Map((window.MACHINE_UPDATES||[]).map(h=>[h.id,h])),localChanges=new Map();
let heroes=[],mode='setup',count=3,chosen=[],revision=0;
const defaultRoles=['tank','damage','support','tank','damage','support'];
let slots=defaultRoles.slice();
const tag=(i,r)=>'<div class="tag"><em>P'+(i+1)+'</em>'+(r?'<i></i>'+ico(r)+roles[r]:'')+'</div>';
const mark=content=>'<div class="mark"><svg class="halo" viewBox="0 0 100 114"><polygon points="50,5 95,30.5 95,83.5 50,109 5,83.5 5,30.5"/><polygon points="50,0 100,28.5 100,85.5 50,114 0,85.5 0,28.5"/></svg>'+content+'</div>';
const holder=()=>document.createElement('article');
function rebuild(){
 heroes=[...new Map([...baseHeroes,...webChanges,...localChanges]).values()];
}
rebuild();
function layout(step){
 mode=step;machine.dataset.mode=step;machine.dataset.count=count;
 board.style.setProperty('--n',count);board.style.setProperty('--rows',Math.ceil(count/2));
 $('counts').hidden=step!=='setup';
 $('manage').hidden=step!=='setup';
 const txt={setup:'추첨 시작',reveal:'건너뛰기',results:'전체 리롤'}[step];
 $('action').innerHTML='<span>'+ico(step==='reveal'?'skip':'dice')+txt+'</span>';
 board.setAttribute('aria-label',step==='setup'?'플레이어별 역할 선택':'추첨 결과');
}
function setupCard(i){
 const el=holder(),role=slots[i];
 el.dataset.role=role;el.className='card';
 el.setAttribute('aria-label','P'+(i+1)+' '+roles[role]);
 el.innerHTML='<div class="surface"></div>'+tag(i)+mark(ico(role,'big'))+'<div class="role-text">'+roles[role]+'</div><div class="options"></div>';
 for(const [r,label] of Object.entries(roles)){
   const btn=document.createElement('button');
   btn.className='choose';btn.innerHTML=ico(r);btn.title=label;
   btn.setAttribute('aria-pressed',String(r===role));btn.setAttribute('aria-label','P'+(i+1)+' '+label);
   btn.onclick=()=>{
    if(mode!=='setup')return;
    slots[i]=r;const re=setupCard(i);el.replaceWith(re);re.querySelector('[aria-pressed=true]').focus({preventScroll:true});
   };
   el.lastElementChild.append(btn);
 }
 return el;
}
function setup(){
 layout('setup');chosen=[];
 $('counts').replaceChildren();
 for(let k=2;k<=6;k++){
  const b=document.createElement('button');
  b.className='numb plate';b.innerHTML='<span>'+k+'인</span>';
  b.setAttribute('aria-pressed',String(k===count));
  b.onclick=()=>{count=k;setup();$('counts').children[k-2].focus({preventScroll:true})};
  $('counts').append(b);
 }
 board.replaceChildren(...slots.slice(0,count).map((_,i)=>setupCard(i)));
}
function card(i,state){
 const el=holder();
 if(state==='pending'){
  el.className='card pending';el.innerHTML=tag(i,slots[i])+'<div class="surface"></div>'+mark('<strong>?</strong>')+'<div class="waiting">대기 중<small>•••</small></div>';
  return el;
 }
 const hero=chosen[i],name=hero.name;el.className='card drawn '+state;
 el.style.setProperty('--c',hero.color);el.style.setProperty('--light','color-mix(in srgb,var(--c),white 37%)');el.style.setProperty('--dark','color-mix(in srgb,var(--c),#162747 60%)');
 el.innerHTML=tag(i,hero.role)+'<div class="surface"><div class="portrait"></div></div><div class="hero-name"></div>';
 const portrait=el.querySelector('.portrait');
 const focus={dva:43,genji:52,ramattra:63,illari:63,winston:42,mizuki:48,hanzo:39,baptiste:42,mercy:55,anran:54,reinhardt:54,
    dmon:45,doomfist:46,mauga:57,sigma:60,zarya:57,'junker-queen':63,hazard:54,reaper:56,bastion:60,vendetta:60,venture:46,
    sojourn:44,'soldier-76':46,symmetra:44,sierra:58,shion:55,ashe:45,echo:60,emre:55,tracer:48,pharah:62,
    freja:59,ana:34,lifeweaver:44,lucio:55,moira:57,brigitte:57,sombra:43,wuyang:59,zenyatta:55,juno:56};if(count>=4&&focus[hero.id])portrait.style.setProperty("--focus",focus[hero.id]+"%");
 if(hero.image){
   const img=new Image();img.src=hero.image;img.alt='';img.draggable=false;img.onerror=()=>portrait.textContent=name.slice(0,1);portrait.append(img);
 }else portrait.textContent=name.slice(0,1);
 const title=el.querySelector('.hero-name');title.textContent=name;
 if(name.length>=5)title.classList.add(name.length>=6?'long':'wide');
 if(name.length>6)title.style.transform='scaleX('+5.6/name.length+')';
 el.setAttribute('aria-label','P'+(i+1)+' '+roles[hero.role]+' '+name);
 if(state==='result'){
  const b=document.createElement('button');b.className='retry';
  b.innerHTML=ico('re')+'리롤';
  b.setAttribute('aria-label','P'+(i+1)+' '+name+' 리롤');b.title=roles[slots[i]]+' 재추첨';
  b.onclick=()=>roll(i);el.append(b);
 }else{
  const s=document.createElement('div');s.className='status';
  s.innerHTML=state==='active'?ico('sound')+'<canvas width="240" height="48" aria-hidden="true"></canvas>':ico('ok');
  el.append(s);
 }
 return el;
}
function complete(skip){
 ++revision;Mixer.cancel(skip?280:0);
 layout('results');
 board.replaceChildren(...chosen.map((_,i)=>card(i,'result')));
 $('live').textContent=chosen.map((h,i)=>'P'+(i+1)+' '+h.name).join(', ');
}
async function roll(only=-1){
 if(mode==='reveal')return;
 const first=mode==='setup';
 try{chosen=Roulette.draw(heroes,slots.slice(0,count),chosen,only)}catch(err){notify(err.message);return}
 const id=++revision;
 Mixer.cancel();Mixer.start();layout('reveal');
 const queue=chosen.map((h,i)=>i).filter(i=>only<0||only===i);
 board.replaceChildren(...chosen.map((h,i)=>card(i,queue.includes(i)?'pending':'done')));
 const audio=queue.map(i=>{
  const h=chosen[i];
  const clip=Roulette.voice(h.id,h.voices||window.VOICES?.[h.id]);
  if(h.image)new Image().src=h.image;
  return {h,clip,ready:Mixer.load(clip?.src)};
 });
 const song=first?Mixer.load('draw.mp3'):Promise.resolve(null);
 const [music]=await Promise.all([Promise.race([song,delay(3200)]),delay(120)]);
 if(id!==revision)return;
 if(first)Mixer.music(music);
 await delay(220);
 for(const [j,i] of queue.entries()){
  if(id!==revision)return;
  const {h,clip,ready}=audio[j],data=await Promise.race([ready,delay(3700)]);
  if(id!==revision)return;
  const current=card(i,'active');
  board.children[i].replaceWith(current);
  $('live').textContent='P'+(i+1)+' '+h.name;
  const canvas=current.querySelector('canvas');
  if(!data)canvas.parentElement.replaceChildren(ico('mute'));
  await Mixer.line(data,canvas,j===queue.length-1,()=>{if(clip)Roulette.remember(h.id,clip.src)});
  if(id!==revision)return;
  if(j<queue.length-1){
    current.replaceWith(card(i,'done'));
    await delay(170);
  }
 }
 if(id===revision)complete(false);
}
$('action').onclick=()=>mode==='reveal'?complete(true):roll();
$('reset').onclick=()=>{
 ++revision;Mixer.cancel();count=3;slots=defaultRoles.slice();setup();$('live').textContent='참여 인원 및 역할 초기화';
};
setup();
