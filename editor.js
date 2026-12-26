'use strict';
(()=>{
 const groups={common:'일반',special:'특별',rare:'희귀'};
 const db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('manggame-roster',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('edits',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
 async function store(method,value){
  const conn=await db;
  return new Promise((resolve,reject)=>{
   const tx=conn.transaction('edits',method==='getAll'?'readonly':'readwrite');
   const op=tx.objectStore('edits')[method](value);
   tx.oncomplete=()=>resolve(op.result);
   tx.onabort=()=>reject(tx.error);
  })
 }
 const loaded=store('getAll',undefined).then(records=>{
  for(const r of records)localChanges.set(r.id,r);
  rebuild();
 }).catch(()=>{});
 let selected=null;
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt;if(cls)e.className=cls;return e};
 const form=$('form'),list=$('ed-list'),editor=$('editor');
 const read=f=>new Promise((resolve,reject)=>{
   const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=()=>reject(fr.error);fr.readAsDataURL(f);
 });
 function listHeroes(){
  form.hidden=true;list.hidden=false;
  const q=$('search').value.toLowerCase().replace(/\s/g,'');
  $('grid').replaceChildren();$('total').textContent=heroes.length+'명';
  for(const role of ['tank','damage','support']){
   const names=heroes.filter(h=>h.role===role&&(h.name+h.id).toLowerCase().replace(/\s/g,'').includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
   if(!names.length)continue;
   const row=el('div','','tiles');$('grid').append(el('h3',roles[role]+' · '+names.length),row);
   for(const h of names){
    const btn=el('button','');btn.title=h.name;
    const pic=el('div','');pic.style.backgroundColor=h.color;
    if(h.image){const img=new Image();img.src=h.image;img.alt='';pic.append(img)}else pic.textContent=h.name[0];
    btn.append(pic,el('span',h.name));btn.onclick=()=>edit(h);row.append(btn);
   }
  }
  if(!$('grid').children.length)$('grid').append(el('p','검색 결과가 없어요.'));
 }
 function edit(hero){
   selected=hero;list.hidden=true;form.hidden=false;form.reset();$('note').textContent='';
   $('title').textContent=hero?'영웅 수정':'영웅 추가';
   $('name').value=hero?.name||'';$('color').value=hero?.color||'#1984dc';$('role').value=hero?.role||'tank';
   $('clips').replaceChildren();
   for(const [k,label] of Object.entries(groups)){
    const n=(hero?.voices||window.VOICES?.[hero?.id])?.[k]?.length||0;
    const l=el('label',label+' 보이스 · '+n+'개');
    const input=el('input','');input.id='files_'+k;input.type='file';input.accept='audio/*';input.multiple=true;
    l.append(input);$('clips').append(l);
   }
   $('restore').hidden=!hero||!localChanges.has(hero.id);
   $('restore').textContent=(baseHeroes.has(hero?.id)||webChanges.has(hero?.id))?'수정 전으로 복원':'추가한 영웅 삭제';
   $('name').focus();
 }
 async function change(h,remove=false){
   let saved=true;
   try{await store(remove?'delete':'put',remove?h.id:h)}catch{saved=false}
   if(remove)localChanges.delete(h.id);else localChanges.set(h.id,h);
   rebuild();$('search').value='';listHeroes();
   $('title').textContent='';
   if(!saved)alert('이 브라우저의 저장 공간을 쓸 수 없어요. 수정본 내보내기로 보관해 주세요.');
 }
 $('restore').onclick=()=>{if(selected&&confirm(selected.name+' · '+$('restore').textContent+'할까요?'))change(selected,true)};
 form.onsubmit=async e=>{
  e.preventDefault();
  const title=$('name').value.trim(),nameKey=v=>v.toLowerCase().replace(/[\s.·:]/g,'');
  if(!title||!nameKey(title)||heroes.some(h=>h.id!==selected?.id&&nameKey(h.name)===nameKey(title))){$('note').textContent='중복되지 않는 영웅 이름을 입력해 주세요.';return}
  const h={...selected,id:selected?.id||'hero-'+Date.now(),name:title,role:$('role').value,color:$('color').value};
  const b=form.querySelector('[type=submit]');b.disabled=true;
  try{
    const f=$('face').files[0];
    if(f){
      if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5e6)throw Error('5MB 이하의 PNG, JPEG, WebP 파일을 선택해 주세요.');
      h.image=await read(f);
    }
    for(const k in groups){
      const files=[...$('files_'+k).files];
      if(!files.length)continue;
      if(files.some(file=>!file.type.startsWith('audio/')||file.size>3e6))throw Error('3MB 이하의 짧은 음성 파일을 선택해 주세요.');
      if(files.reduce((sum,f)=>sum+f.size,0)>12e6)throw Error('분류별 음성은 합계 12MB까지 가능해요.');
      h.voices={...(h.voices||window.VOICES?.[h.id]),[k]:await Promise.all(files.map(read))};
    }
    await change(h);
  }catch(err){$('note').textContent=err.message}finally{b.disabled=false}
 };
 $('search').oninput=listHeroes;$('add').onclick=()=>edit(null);$('back').onclick=listHeroes;
 $('manage').onclick=async()=>{await loaded;$('search').value='';listHeroes();editor.showModal();$('grid').scrollTop=0};
 $('about').onclick=()=>$('credits').showModal();
 $('export').onclick=()=>{
  const text='window.MACHINE_UPDATES = '+JSON.stringify([...new Map([...webChanges,...localChanges]).values()],null,2)+';\n';
  const url=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
  const a=el('a','');a.href=url;a.download='updates.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.onclick=e=>{if(e.target===d){let box=d.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)d.close()}};
 });
})();
