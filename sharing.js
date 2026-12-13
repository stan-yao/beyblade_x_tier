const comboDraftKey='bey_combo_draft_v2';
let comboVersion=0, draftReady=false;
const assetCache=new Map();
function shareAsset(url){
  if(!url) return Promise.resolve(null);
  if(assetCache.has(url)) return assetCache.get(url);
  const job=new Promise(resolve=>{
    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>resolve(img);
    img.onerror=()=>{
      if(thumbnails[url] && img.getAttribute('src')!==thumbnails[url]) img.src=thumbnails[url];
      else {assetCache.delete(url);resolve(null)}
    };
    img.src=url;
  });
  if(assetCache.size>=64) assetCache.delete(assetCache.keys().next().value);
  assetCache.set(url,job);
  return job;
}
function saveComboDraft(){
  if(!draftReady) return;
  const {bgId,combos,note,showNames}=shareState;
  try{
    localStorage.setItem(comboDraftKey,JSON.stringify({bgId,note,showNames,combos:combos.map(combo=>
      Object.fromEntries(Object.entries(combo).map(([cat,x])=>[cat,x&&{id:x.id,img:x._variantImgUrl}]))
    )}));
  }catch{}
}
function restoreComboDraft(){
  if(draftReady) return;
  draftReady=true;
  try{
    const d=JSON.parse(localStorage.getItem(comboDraftKey));
    if(!d || !Array.isArray(d.combos)) return;
    if(BG_THEMES.some(t=>t.id===d.bgId)||SPECIAL_THEMES.some(t=>t.id===d.bgId&&(!t.code||getUnlockedIds().includes(t.id)))) shareState.bgId=d.bgId;
    shareState.note=String(d.note||'');
    shareState.showNames=!!d.showNames;
    shareState.combos.forEach((combo,i)=>{
      for(const cat of Object.keys(combo)){
        const v=d.combos[i]?.[cat];
        if(!v) continue;
        const item=DB.find(x=>x.id===v.id&&x.cat===cat);
        if(!item&&!PART_VARIANTS[v.id]) continue;
        combo[cat]={...(item||{cat,id:v.id,name:v.id})};
        if(v.img&&PART_VARIANTS[v.id]?.some(a=>a.img===v.img)) combo[cat]._variantImgUrl=v.img;
      }
    });
  }catch{}
}
function pickerSource(owned){
  shareState.pickerTarget.owned=owned;
  document.querySelectorAll('#bladePicker .vault-tab').forEach((b,i)=>b.classList.toggle('active',i===Number(owned)));
  renderPartPickerList(document.getElementById('bladePickerSearch').value);
}
function collectionPart(v){
  const base=DB.find(a=>a.cat===v.cat&&a.id===v.id);
  return {...base,cat:v.cat,id:v.id,name:v.title,color:v.color,productCode:v.source,
    count:v.n,collectionKey:v.key,_variantImgUrl:v.blade?undefined:v.img};
}
function ownedPicker(list,q){
  const {row,part}=shareState.pickerTarget;
  let inventory;
  try { inventory=renderCollection.snapshot() }
  catch { list.textContent='無法讀取收藏，請至倉庫確認存檔。';return }
  const items=inventory.filter(x=>x.cat===part&&x.n&&norm([x.id,x.title,x.color,x.source].join(' ')).includes(norm(q)));
  list.replaceChildren();
  for(const x of items){
    const b=document.createElement('button');
    b.className='blade-picker-item';
    b.style.cssText='width:100%;background:none;color:inherit;border:0;text-align:left';
    if(x.img) b.innerHTML='<img width="48" height="48" '+previewAttrs(x.img)+'>';
    b.append([x.title,x.blade?x.id:x.color,x.source,'×'+x.n].filter(Boolean).join(' · '));
    b.onclick=()=>{
      const combo=shareState.combos[row];
      combo[part]=collectionPart(x);
      for(const v of x.kit||[]) if(!combo[v.cat]&&inventory.some(a=>a.key===v.key&&a.n)) combo[v.cat]=collectionPart(v);
      closeBladePicker();
      renderSharePage();
    };
    list.append(b);
  }
  if(!items.length) list.textContent='沒有符合的收藏品';
}
