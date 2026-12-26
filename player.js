'use strict';
const $=id=>document.getElementById(id);
const ico=(id,cls='')=>'<svg aria-hidden="true" class="'+cls+'"><use href="#'+id+'"/></svg>';
const delay=ms=>new Promise(res=>setTimeout(res,ms));
let messageTimer;
function notify(message){
 $('msg').textContent=message;$('msg').hidden=false;
 clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('msg').hidden=true,3200);
}
const Mixer=(()=>{
 const config={level:75,voiceVol:95,musicVol:72,muted:false};
 try{Object.assign(config,JSON.parse(localStorage.getItem('machine-sound')||'{}'))}catch{}
 let ac,master,speech,bgm,meter,bg,voice,worker,frame,release,tail=1;
 const web=!!(window.AudioContext||window.webkitAudioContext);
 const values=new Uint8Array(256);
 function start(){
  if(web&&!ac) {
    ac=new (window.AudioContext||window.webkitAudioContext)();
    master=ac.createGain();master.connect(ac.destination);
    speech=ac.createGain();bgm=ac.createGain();meter=ac.createAnalyser();
    bgm.gain.value=0;meter.fftSize=512;meter.smoothingTimeConstant=.56;meter.maxDecibels=-10;
    speech.connect(meter);meter.connect(master);bgm.connect(master);
  }
  if(ac?.state==='suspended')ac.resume().catch(()=>{});
  sync();
 }
 function sync(){
   const main=config.muted?0:config.level/100;
   const dialog=config.voiceVol/100;
   const loudPart=bg?.started && time(bg)>20.5;
   const score=config.musicVol/100 * (voice?.started ? 0.112 : 0.175) * (loudPart ? 0.53 : 1);
   if(ac){
    const now=ac.currentTime;
    master.gain.setTargetAtTime(main,now,.018);
    speech.gain.setTargetAtTime(dialog,now,.02);
    bgm.gain.setTargetAtTime(score,now,.065);
   }else{
    if(voice?.el)voice.el.volume=main*dialog;
    if(bg?.el)bg.el.volume=main*score*tail;
   }
 }
 function update(){
   for(const id of ['level','allVol','voiceVol','musicVol']){
    let val=config[id==='allVol'?'level':id];
    $(id).value=val;$(id).style.setProperty('--fill',val+'%');
   }
   const quiet=config.muted||!config.level;
   $('muteBtn').innerHTML=ico(quiet?'mute':'sound');
   $('muteBtn').title=quiet?'음소거 해제':'음소거';
   $('muteBtn').setAttribute('aria-label',$('muteBtn').title);
   try{localStorage.setItem('machine-sound',JSON.stringify(config))}catch{}
   sync();
 }
 for(const id of ['level','allVol','voiceVol','musicVol']){
   $(id).oninput=()=>{config[id==='allVol'?'level':id]=Number($(id).value);config.muted=false;update()};
 }
 $('muteBtn').onclick=()=>{
   if(!config.level){config.level=75;config.muted=false}else config.muted=!config.muted;
   update();
 };
 const mix=open=>{$('mixer').hidden=!open;$('settings').setAttribute('aria-expanded',String(open))};
 $('settings').onclick=()=>mix($('mixer').hidden);
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tools'))mix(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')mix(false)});
 $('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();
    else throw Error();
  }catch{notify('이 브라우저에서는 전체 화면을 지원하지 않아요.')}
 };
 document.addEventListener('fullscreenchange',()=>{
  $('fullscreen').title=document.fullscreenElement?'전체 화면 종료':'전체 화면';
  $('fullscreen').setAttribute('aria-label',$('fullscreen').title);
 });
 update();
 const loading=new Map();
 function load(src){
  if(!src)return Promise.resolve(null);
  src=window.LOCAL_SOUNDS?.[src]||src;
  if(loading.has(src))return loading.get(src);
  const track=(async()=>{
   if(!ac){
    const a=new Audio(src);a.preload='auto';a.load();return a;
   }
   const c=new AbortController(),limit=setTimeout(()=>c.abort(),6000);
   try{
    const res=await fetch(src,{signal:c.signal});
    if(!res.ok)throw Error();
    return await ac.decodeAudioData(await res.arrayBuffer());
   }catch{return null}finally{clearTimeout(limit)}
  })();
  if(ac){
   if(loading.size>30)loading.delete(loading.keys().next().value);
   loading.set(src,track);
   track.then(data=>{if(!data)loading.delete(src)});
  }
  return track;
 }
 const time=t=>t.el?t.el.currentTime:Math.max(0,ac.currentTime-t.at);
 function stop(t){
  if(!t||t.stopped)return;
  t.stopped=true;
  if(t.el)t.el.pause();
  if(t.node){try{t.node.stop()}catch{}t.node.disconnect();t.env.disconnect()}
  t.end();
 }
 function play(data,music=false){
   if(!data)return null;
   let t={};
   t.done=new Promise(end=>t.end=end);
   if(ac){
     t.node=ac.createBufferSource();t.node.buffer=data;t.env=ac.createGain();
     t.node.connect(t.env);t.env.connect(music?bgm:speech);
     t.node.onended=t.end;t.at=ac.currentTime;t.started=true;
     t.node.start();
   }else{
     t.el=data;t.el.onended=t.end;t.el.onerror=t.end;t.el.volume=0;
     t.el.play().then(()=>{t.started=true;sync()}).catch(t.end);
   }
   return t;
 }
 function fade(ms){
   const t=bg;
   if(!t||t.stopped)return;
   if(t.fading&&t.fading<=performance.now()+ms)return;
   t.fading=performance.now()+ms;
   if(ac){
    const g=t.env.gain,now=ac.currentTime;
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now);
    else{const old=g.value;g.cancelScheduledValues(now);g.setValueAtTime(old,now)}
    g.linearRampToValueAtTime(0,now+ms/1000);
   }else{
    clearInterval(t.f);
    let from=tail;
    t.f=setInterval(()=>{tail=from*Math.max(0,(t.fading-performance.now())/ms);sync();if(!tail)clearInterval(t.f)},25);
   }
   clearTimeout(t.timer);t.timer=setTimeout(()=>{stop(t);if(t===bg)bg=null},ms+5);
 }
 function cancel(fadeMs=0){
   release?.();release=null;stop(voice);voice=null;
   cancelAnimationFrame(frame);clearInterval(worker);
   if(bg){
    if(fadeMs)fade(fadeMs);
    else {clearTimeout(bg.timer);clearInterval(bg.f);stop(bg);bg=null}
   }
 }
 function music(data){
  tail=1;bg=play(data,true);sync();
  if(bg)worker=setInterval(()=>{if(bg&&!bg.stopped)sync();else clearInterval(worker)},300);
 }
 function bars(canvas){
   if(!canvas)return;
   const ctx=canvas.getContext('2d');
   function draw(){
    if(!canvas.isConnected)return;
    ctx.clearRect(0,0,240,48);
    if(meter)meter.getByteFrequencyData(values);
    ctx.fillStyle='#ff8c21';
    for(let i=0;i<20;i++){
     let v=meter?values[Math.round(1+Math.abs(i-10)*3.4)]/255:.35+Math.sin(i+performance.now()/112)*.23;
     const h=5+42*v;
     ctx.beginPath();ctx.roundRect(2+i*12,24-h/2,8,h,4);ctx.fill();
    }
    frame=requestAnimationFrame(draw);
   }
   draw();
 }
 async function line(data,canvas,isLast,whenStarted){
  const here=play(data);voice=here;sync();bars(canvas);
  let interrupted=false;
  const interrupt=new Promise(res=>release=()=>{interrupted=true;res()});
  const begin=performance.now();
  const durationMs=()=>Math.max(1200,Math.min(12500,(Number.isFinite(data?.duration)?data.duration*1000:1e3)+100));
  let planned=false;
  function beginLine(){
   if(interrupted||planned)return;
   planned=true;
   if(here?.started)whenStarted();
   if(isLast&&bg){
     let len=durationMs();
     here.out=setTimeout(()=>{if(!interrupted)fade(Math.min(1500,len-70))},Math.max(0,len-1500));
   }
  }
  if(here?.el)here.el.onplaying=beginLine;
  else if(here)beginLine();
  else if(isLast)fade(1080);
  if(here)await Promise.race([interrupt,here.done,delay(13000)]);
  if(!interrupted&&here?.el&&!planned&&isLast)fade(260);
  const extra=Math.max(100,1200-(performance.now()-begin));
  if(!interrupted)await Promise.race([delay(extra),interrupt]);
  if(here)clearTimeout(here.out);
  if(!interrupted){cancelAnimationFrame(frame);stop(here);voice=null;sync();release=null}
 }
 return {start,load,cancel,music,line};
})();
