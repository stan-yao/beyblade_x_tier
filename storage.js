const vaultKeys = {
  legacy:'bey_inventory_v1', current:'bey_inventory_v2',
  original:'bey_inventory_v1_backup', previous:'bey_inventory_v2_previous'
};
const inventoryFields=['ownedBlades','blade','ratchet','bit','assist','bladeCover'];
function validateInventory(data){
  const invalid=()=>{throw new Error('存檔格式不正確')};
  const record=x=>x && typeof x==='object'&&!Array.isArray(x);
  const safe=s=>typeof s==='string'&&!/[<>"'`\\]/.test(s);
  if(!record(data)||(!data.collection&&!inventoryFields.some(k=>Array.isArray(data[k])))) invalid();
  for(const k of inventoryFields){
    if(k in data&&(!Array.isArray(data[k])||!data[k].every(safe))) invalid();
  }
  if('partVariants' in data){
    if(!record(data.partVariants)) invalid();
    for(const list of Object.values(data.partVariants)){
      if(!Array.isArray(list)||!list.every(i=>Number.isSafeInteger(i)&&i>=0)) invalid();
    }
  }
  if('collection' in data){
    if(!record(data.collection)) invalid();
    for(const [key,v] of Object.entries(data.collection)){
      const parts=JSON.parse(key);
      if(!Array.isArray(parts)||parts.length!==4||!parts.every(safe)||!parts[1]||
        !['blade','assist','ratchet','bit'].includes(parts[0])||JSON.stringify(parts)!==key||
        !Number.isSafeInteger(v?.n)||v.n<0) invalid();
    }
  }
  return data;
}
function emptyInventory(){
  return Object.fromEntries(inventoryFields.map(k=>[k,[]]));
}
function writeInventory(key,raw){
  localStorage.setItem(key,raw);
  if(localStorage.getItem(key)!==raw) throw new Error('儲存失敗');
}
function saveInventory(data){
  writeInventory(vaultKeys.current,JSON.stringify(validateInventory(data)));
}
function loadInventory(){
  const current=localStorage.getItem(vaultKeys.current);
  if(current!==null) return validateInventory(JSON.parse(current));
  const old=localStorage.getItem(vaultKeys.legacy);
  if(old===null) return emptyInventory();
  const legacy=validateInventory(JSON.parse(old));
  if(!DB.length||!Object.keys(PART_VARIANTS).length) throw new Error('資料尚未載入');
  if(localStorage.getItem(vaultKeys.original)===null) writeInventory(vaultKeys.original,old);
  const migrated=renderCollection.convert(legacy);
  saveInventory(migrated);
  return migrated;
}
function replaceInventory(data){
  validateInventory(data);
  if(!DB.length||!Object.keys(PART_VARIANTS).length) throw new Error('資料尚未載入');
  if(localStorage.getItem(vaultKeys.current)===null&&localStorage.getItem(vaultKeys.legacy)!==null){
    loadInventory();
  }
  const next=validateInventory(renderCollection.convert(data));
  const current=localStorage.getItem(vaultKeys.current);
  if(current!==null){
    try {validateInventory(JSON.parse(current))}
    catch {saveInventory(next);return}
    writeInventory(vaultKeys.previous,current);
  }
  saveInventory(next);
  renderBackupActions();
}
function renderBackupActions(){
  const box=document.getElementById('backupActions');
  if(!box) return;
  box.replaceChildren();
  for(const [key,title] of [[vaultKeys.original,'復原首次轉換前的庫存'],[vaultKeys.previous,'復原上次匯入或復原前的庫存']]){
    if(localStorage.getItem(key)===null) continue;
    const btn=document.createElement('button');
    btn.textContent=title;
    btn.className='vault-tab';
    btn.onclick=()=>{
      if(!confirm(title+'？目前的庫存將被取代。')) return;
      try{
        replaceInventory(JSON.parse(localStorage.getItem(key)));
        showTransferMsg('importResult','庫存已復原。','success');
      }catch{showTransferMsg('importResult','復原失敗，請確認存檔和裝置空間。','danger')}
    };
    box.append(btn);
  }
}
