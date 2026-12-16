let catalogReady;
const snapshotKey='bey_catalog_v2_1';
let activeSnapshot, pendingSnapshot, checking=false, checkedAt=0;
function validateSnapshot(snapshot){
  const headers={main:'分類',parts:'圖片',variants:'顏色',combos:'site_blade_id'};
  for(const [key,field] of Object.entries(headers)){
    const csv=snapshot[key];
    if(key==='combos'&&csv==='') continue;
    if(typeof csv!=='string'||!csv.split('\n',1)[0].includes(field)||!csv.trim().includes('\n')) throw Error(key);
  }
  if(!snapshot.main.includes('"blade"')||!snapshot.parts.includes('"bit"')||
    !snapshot.variants.includes('"ratchet"')||(snapshot.combos&&!snapshot.combos.includes('total_wins'))) throw Error('資料不完整');
  return snapshot;
}
async function fetchSnapshot(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const files={main:sheetUrl,parts:partsSheetUrl,variants:VARIANTS_CSV,combos:comboStatsUrl};
    const pairs=await Promise.all(Object.entries(files).map(async ([name,url])=>{
      try{
        const res=await fetch(url,{cache:'no-cache',signal:controller.signal});
        if(!res.ok) throw Error(name);
        const text=await res.text();
        if(name==='combos'&&!text.startsWith('"site_recommendation_rank"')) throw Error(name);
        return [name,text];
      }catch(e){
        if(name!=='combos') throw e;
        return [name,activeSnapshot?.combos||''];
      }
    }));
    return validateSnapshot(Object.fromEntries(pairs));
  }finally{clearTimeout(timer)}
}
function cacheSnapshot(snapshot){
  try{localStorage.setItem(snapshotKey,JSON.stringify(snapshot))}catch{}
}
function useSnapshot(snapshot){
  const main=parseCSV(snapshot.main), parts=parseCSV(snapshot.parts);
  if(!main.some(r=>r[2]==='blade')||!parts.some(r=>r[1]==='bit')) throw Error('資料不完整');
  processData(main,parts,(main[0][14]||'未知日期')+' 更新');
  processVariants(snapshot.variants);
  loadComboStats(snapshot.combos);
  activeSnapshot=snapshot;
}
let refreshTimer, lastInteraction=0;
for(const event of ['scroll','pointerdown','keydown','input']){
  window.addEventListener(event,()=>{lastInteraction=Date.now()},{passive:true,capture:true});
}
function applyWhenIdle(){
  clearTimeout(refreshTimer);
  if(!pendingSnapshot||document.hidden) return;
  const next=pendingSnapshot;
  if(next.main===activeSnapshot.main && next.parts===activeSnapshot.parts &&
     next.variants===activeSnapshot.variants){
    loadComboStats(next.combos);
    activeSnapshot=next;
  }else{
    // Keep the catalog stable while a detail or editor holds references to it.
    if(Date.now()-lastInteraction<1200 || document.querySelector(
      'dialog[open],.vault-page.active,.share-page.active,.scorer-page.active,#simulatorPage.active,#main :focus-visible,#main :active')){
      refreshTimer=setTimeout(applyWhenIdle,1500);
      return;
    }
    const top=scrollY;
    useSnapshot(next);
    if(scrollY!==top) window.scrollTo({top,behavior:'instant'});
  }
  pendingSnapshot=null;
}
async function checkForUpdate(){
  if(!activeSnapshot||checking||document.hidden) return;
  checking=true;
  checkedAt=Date.now();
  try{
    const next=await fetchSnapshot();
    const changed=Object.keys(next).some(k=>next[k]!==activeSnapshot[k]);
    if(changed||pendingSnapshot) cacheSnapshot(next);
    pendingSnapshot=changed?next:null;
    applyWhenIdle();
  }catch{}finally{checking=false}
}
async function startCatalog(){
  try{
    useSnapshot(validateSnapshot(JSON.parse(localStorage.getItem(snapshotKey))));
    setTimeout(checkForUpdate,1200);
  }catch{
    try{
      const fresh=await fetchSnapshot();
      useSnapshot(fresh);
      cacheSnapshot(fresh);
      checkedAt=Date.now();
    }catch(e){
      console.warn('資料載入失敗',e);
      document.getElementById('main').innerHTML='<p>暫時無法載入資料。<button onclick="location.reload()">重試</button></p>';
      return;
    }
  }
  for(const key of ['bey_db_v3','bey_img_v2','bey_parts_img_v2','bey_parts_tier_v1','bey_date_v2','bey_combo_stats_v2','bey_combo_stats_full_v2']){
    try{localStorage.removeItem(key)}catch{}
  }
  try{loadInventory()}catch(e){console.warn('保留原存檔，未完成庫存轉換',e)}
  document.addEventListener('visibilitychange',()=>{
    applyWhenIdle();
    if(Date.now()-checkedAt>5*60*1000) checkForUpdate();
  });
  window.addEventListener('online',checkForUpdate);
  setInterval(checkForUpdate,30*60*1000);
}
