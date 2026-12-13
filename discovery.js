let replayingDetail=false;
const recentKey='bey_search_history_v1';
const searchField=document.getElementById('searchInput');
const recentPanel=document.createElement('section');
recentPanel.id='recentSearches';
recentPanel.hidden=true;
recentPanel.setAttribute('aria-label','最近搜尋');
searchField.parentElement.append(recentPanel);
searchField.setAttribute('aria-controls',recentPanel.id);
let recentQueries=[];
try{
  const entries=JSON.parse(localStorage.getItem(recentKey));
  if(Array.isArray(entries)) recentQueries=entries.filter(q=>typeof q==='string'&&q.trim()).slice(0,8);
}catch{}
function storeSearches(){
  try{localStorage.setItem(recentKey,JSON.stringify(recentQueries))}catch{}
}
function rememberSearch(value){
  hideSearches();
  const query=value.trim();
  if(!query) return;
  recentQueries=[query,...recentQueries.filter(q=>norm(q)!==norm(query))].slice(0,8);
  storeSearches();
}
function hideSearches(){
  recentPanel.hidden=true;
  searchField.setAttribute('aria-expanded','false');
}
function showSearches(){
  if(searchField.value||!recentQueries.length) return hideSearches();
  recentPanel.replaceChildren();
  const header=document.createElement('div');
  const clear=document.createElement('button');
  clear.textContent='清除全部';
  clear.onclick=()=>{recentQueries=[];storeSearches();hideSearches()};
  header.append('最近搜尋',clear);
  recentPanel.append(header);
  recentQueries.forEach((query,i)=>{
    const line=document.createElement('div');
    const use=document.createElement('button');
    const label=document.createElement('span');
    label.textContent=query;
    use.append(siteIcon('History'),label);
    use.onclick=()=>{
      hideSearches();
      searchField.value=query;
      searchField.dispatchEvent(new Event('input',{bubbles:true}));
      window.scrollTo(0,0);
    };
    const remove=document.createElement('button');
    remove.title='刪除「'+query+'」';
    remove.setAttribute('aria-label',remove.title);
    remove.append(siteIcon('X'));
    remove.onclick=()=>{recentQueries.splice(i,1);storeSearches();showSearches()};
    line.append(use,remove);
    recentPanel.append(line);
  });
  recentPanel.hidden=false;
  searchField.setAttribute('aria-expanded','true');
}
for(const action of ['focus','click','input']) searchField.addEventListener(action,showSearches);
for(const action of ['pointerdown','focusin']) document.addEventListener(action,e=>{
  if(e.target!==searchField&&!recentPanel.contains(e.target)) hideSearches();
});
searchField.parentElement.addEventListener('keydown',e=>{
  if(e.key==='Escape') hideSearches();
  if(e.key==='ArrowDown'&&!recentPanel.hidden&&e.target===searchField){
    e.preventDefault();
    recentPanel.querySelector('div:nth-child(2) button')?.focus();
  }
});

function itemURL(item,source){
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('id',item.id);
  if(item.cat!=='blade') url.searchParams.set('cat',item.cat);
  if(DB.some(x=>x.cat===item.cat&&x.id===item.id&&x.name!==item.name)) url.searchParams.set('name',item.name);
  if(source) url.searchParams.set('source',source);
  return url;
}
function shareControl(item,url){
  const button=document.createElement('button');
  button.className='detail-share';
  button.title='分享連結';
  button.setAttribute('aria-label',button.title);
  button.append(siteIcon('Share2'));
  button.onclick=async()=>{
    const title=[item.id,item.name!==item.id?item.name:'','BeyTier'].filter(Boolean).join(' · ');
    if(navigator.share){
      try{await navigator.share({title,url:url.href});return}
      catch(e){if(e.name==='AbortError')return}
    }
    try{
      await navigator.clipboard.writeText(url.href);
      const status=document.createElement('span');
      status.className='link-copied';
      status.setAttribute('role','status');
      status.textContent='已複製連結';
      button.parentElement.append(status);
      setTimeout(()=>status.remove(),1800);
    }catch{prompt('複製單品連結',url.href)}
  };
  return button;
}
function openLinkedItem(){
  const url=new URL(location.href);
  const id=url.searchParams.get('id');
  if(!id||!DB.length) return;
  const cat=url.searchParams.get('cat'),name=url.searchParams.get('name'),source=url.searchParams.get('source');
  const matches=DB.filter(x=>norm(x.id)===norm(id)&&(!cat||cat===x.cat)&&(!name||name===x.name));
  const exact=matches.filter(x=>x.id===id);
  const items=exact.length?exact:matches;
  for(const key of ['id','cat','name','source']) url.searchParams.delete(key);
  if(!replayingDetail) history.replaceState(null,'',url);
  if(items.length===1){
    const item=items[0];
    const variant=source&&PART_VARIANTS[item.id]?.some(v=>v.productCode===source);
    openModal(item,variant?source:undefined);
  }else{
    searchField.value=id;
    searchField.dispatchEvent(new Event('input',{bubbles:true}));
  }
}
window.addEventListener('DOMContentLoaded',async()=>{
  await catalogReady;
  openLinkedItem();
});
