const renderCollection = (() => {
  const names = {blade:'戰刃',assist:'輔助',ratchet:'固鎖',bit:'軸心'};
  const modes = ['全部','已擁有','未擁有','重複'];
  let category='', mode=0, query='', originals=true;
  function kitStatus(x,row){
    const n=row(x).n;
    if(!x.kit?.length) return {complete:0, tags:[['待確認',n]]};
    const counts=x.kit.map(v=>row(v).n);
    const uncertain=x.kit.some(v=>v.color==='配色待確認');
    const complete=uncertain?0:Math.min(n,...counts);
    const other=!counts.some(Boolean)?'僅戰刃':uncertain?'待確認':'缺件';
    return {complete,tags:[['完整',complete],[other,n-complete]].filter(([,count])=>count)};
  }
  const badges=state=>state.tags.map(([name,count])=>
    `<span class="ctState" data-kind="${name}">${name} ×${count}</span>`).join('');
  const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const norm = s => s.toLowerCase().replace(/[-\s]/g,'');
  function catalog(){
    const items = new Map();
    function add(cat,id,source='',color='',img='',blade=null){
      const key=JSON.stringify([cat,id,source,color]);
      if(!items.has(key)) items.set(key,{key,cat,id,source,color,img,blade,title:blade?.name||id});
      return items.get(key);
    }
    const parts=(cat,id)=> (PART_VARIANTS[id]||[]).map(v=>add(cat,id,v.productCode,v.color,v.img));
    for(const x of DB){
      if(x.cat==='blade') add('blade',x.id,'','',getImgUrl(x),x);
      else if(names[x.cat] && !parts(x.cat,x.id).length) add(x.cat,x.id,'','',getImgUrl(x));
    }
    for(const x of [...items.values()]){
      if(!x.blade) continue;
      const b=x.blade;
      x.kit=[];
      for(const [cat,id] of [['assist',b.assistBlade && '輔助'+b.assistBlade],['ratchet',b.ratchet],['bit',b.bit]]){
        if(!id || id==='-') continue;
        const hits=parts(cat,id).filter(v=>v.source===b.id);
        x.kit.push(hits.length===1?hits[0]:add(cat,id,b.id,'配色待確認'));
      }
    }
    return {items,add,parts};
  }
  function read(inv,c){
    const data=inv.collection || {};
    const row=x=>data[x.key]??={n:0};
    if(inv.collection) return row;
    // Flatten legacy sets once, keeping separately selected loose pieces.
    for(const id of inv.ownedBlades||[]){
      const b=c.add('blade',id);
      for(const x of [b,...(b.kit||[])]) row(x).n++;
    }
    for(const id of new Set([...(inv.blade||[]),...(inv.bladeCover||[])])) row(c.add('blade',id)).n++;
    for(const cat of ['assist','ratchet','bit']){
      for(const id of inv[cat]||[]){
        const list=c.parts(cat,id);
        const selected=(inv.partVariants?.[cat+'_'+id]||[]).map(i=>list[i]).filter(Boolean);
        for(const x of selected.length?selected:[c.add(cat,id)]) row(x).n++;
      }
    }
    inv.collection=data;
    return row;
  }
  function serialize(inv,all,row){
    const collection={}, loose={bladeCover:[],assist:[],ratchet:[],bit:[]};
    const partVariants={};
    for(const x of all){
      const r=row(x);
      if(!r.n) continue;
      collection[x.key]={n:r.n};
      const ids=loose[x.cat==='blade'?'bladeCover':x.cat];
      if(!ids.includes(x.id)) ids.push(x.id);
      const i=(PART_VARIANTS[x.id]||[]).findIndex(v=>v.color===x.color&&(v.productCode||'')===x.source);
      if(i>=0) (partVariants[x.cat+'_'+x.id]??=[]).push(i);
    }
    return {...inv,...loose,ownedBlades:[],blade:[],collection,partVariants};
  }
  let observer;
  function render(){
    const host=document.getElementById('vaultTabContent');
    const inv=loadInventory(), c=catalog(), row=read(inv,c);
    for(const key of Object.keys(inv.collection)){
      if(!c.items.has(key)) c.add(...JSON.parse(key));
    }
    const all=[...c.items.values()];
    function save(){
      saveInventory(serialize(inv,all,row));
      draw(true);
    }
    host.innerHTML='<section class="collect"><div class="ctTotals"></div><input type="search" placeholder="搜尋型號、名稱、配色" aria-label="搜尋收藏"><div class="ctModes"></div><div class="ctList"></div></section>';
    const $=s=>host.querySelector(s);
    $('.ctModes').insertAdjacentHTML('afterend','<div class="ctViews"></div>');
    $('input').value=query;
    $('input').oninput=e=>{query=e.target.value;draw()};
    const label=x=>[x.blade?x.id:x.color||'配色待確認',x.source].filter(Boolean).join(' · ');
    const thumb=x=>x.img?'<img alt="" '+previewAttrs(x.img)+'>':'<span>?</span>';
    function draw(keepPosition=false){
      observer?.disconnect();
      const sets=mode===1&&originals;
      $('.ctViews').innerHTML=mode===1?['原裝圖鑑','零件圖鑑'].map((name,i)=>
        `<button aria-pressed="${originals===(i===0)}">${name}</button>`).join(''):'';
      $('.ctViews').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
        originals=i===0;
        if(originals) category='';
        draw();
      });
      const groups=[['','全部'],...Object.entries(names)];
      $('.ctTotals').innerHTML=groups.map(([cat,name])=>{
        const set=all.filter(x=>!cat||x.cat===cat);
        return `<button aria-pressed="${category===cat}">${name}<small>${set.filter(x=>row(x).n).length}/${set.length}</small></button>`;
      }).join('');
      $('.ctTotals').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
        category=groups[i][0];
        if(mode===1&&i>1) originals=false;
        draw();
      });
      $('.ctModes').innerHTML=modes.map((m,i)=>`<button aria-pressed="${mode===i}">${m}</button>`).join('');
      $('.ctModes').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
        mode=i;
        if(mode===1&&category&&category!=='blade') originals=false;
        draw();
      });
      const list=all.filter(x=>{
        const r=row(x);
        if(sets) return x.cat==='blade'&&r.n&&[x,...(x.kit||[])].some(v=>norm(v.title+v.id+label(v)).includes(norm(query)));
        return (!category||category===x.cat)&&[true,r.n,!r.n,r.n>1][mode]&&norm(x.title+x.id+label(x)).includes(norm(query));
      });
      const summary=sets?'完整 '+list.reduce((n,x)=>n+kitStatus(x,row).complete,0)+' 組':'持有 '+list.reduce((n,x)=>n+row(x).n,0)+' 件';
      const grid=$('.ctList');
      const limit=keepPosition?Math.max(48,grid.childElementCount-1):48;
      grid.innerHTML=`<div class="ctSummary">${list.length} 款 · ${summary}</div>`;
      if(!list.length){
        grid.insertAdjacentHTML('beforeend',sets?'<p>沒有符合的戰刃，散件請見零件圖鑑。</p>':'<p>目前沒有符合的收藏品</p>');
        return;
      }
      let shown=0;
      function append(count){
        const batch=list.slice(shown,shown+count);
        grid.insertAdjacentHTML('beforeend',batch.map(x=>{
          const r=row(x);
          return `<button class="ctItem owned-blade-card${r.n?' owned':''}">
            <span class="ctArt">${thumb(x)}</span>
            ${r.n?'<b>×'+r.n+'</b>':''}
            <span class="ctName">${esc(x.title)}</span>
            <small>${esc(x.blade?x.id:x.color||'配色待確認')}</small>
            ${x.source?'<small>'+esc(x.source)+'</small>':''}
            ${sets?badges(kitStatus(x,row)):''}
          </button>`;
        }).join(''));
        batch.forEach(x=>grid.children[++shown].onclick=()=>edit(x));
        if(shown<list.length) observer.observe(grid.lastElementChild);
      }
      if(window.IntersectionObserver){
        const watch=new IntersectionObserver(entries=>{
          if(watch!==observer||!grid.isConnected||!entries.some(e=>e.isIntersecting)) return;
          watch.disconnect();
          append(48);
        },{root:document.getElementById('vaultPage'),rootMargin:'600px'});
        observer=watch;
      }
      append(observer?limit:list.length);
    }
    function edit(x){
      const d=document.createElement('dialog');
      d.className='ctEdit';
      document.body.append(d);
      d.onclose=()=>d.remove();
      const r=row(x);
      function adjust(items,delta){
        for(const item of items){
          const entry=row(item);
          entry.n+=delta;
        }
        try{save()}catch{
          for(const item of items) row(item).n-=delta;
          alert('無法儲存，請確認裝置空間。這次變更未套用。');
        }
        refresh();
      }
      function refresh(){
        const kit=x.kit||[];
        d.innerHTML=`<button class="ctClose" aria-label="關閉">×</button>${thumb(x)}<strong>${esc(x.title)}</strong><small>${esc(label(x))}</small>
          ${kit.length?`<div class="ctKit">${r.n?badges(kitStatus(x,row)):''}
            ${kit.map(v=>{
              const need=r.n-row(v).n;
              return `<div><span>${esc(v.id+' · '+v.color)}</span><small>${v.color==='配色待確認'?'待確認':need>0?'缺 '+need+' 件':'持有 '+row(v).n+' 件'}</small></div>`;
            }).join('')}</div><button class="ctAdd">整顆收藏 ＋</button>`:''}
          <div class="ctCount"><button aria-label="減少一件" ${!r.n?'disabled':''}>−</button><span>${x.blade?'僅戰刃':'持有'} × ${r.n}</span><button aria-label="增加一件">＋</button></div>
          ${kit.length&&r.n?'<button class="ctRemove">移除整顆</button>':''}
          `;
        d.querySelector('.ctClose').onclick=()=>d.close();
        if(kit.length) d.querySelector('.ctAdd').onclick=()=>adjust([x,...kit],1);
        if(kit.length&&r.n) d.querySelector('.ctRemove').onclick=()=>{
          const held=kit.filter(v=>row(v).n);
          if(confirm('移除 '+x.id+' 戰刃及以下持有的原裝零件各一件？\n'+held.map(v=>v.id+' '+v.color).join('\n'))) adjust([x,...held],-1);
        };
        d.querySelectorAll('.ctCount button').forEach((b,i)=>b.onclick=()=>adjust([x],i?1:-1));
      }
      refresh(); d.showModal();
    }
    draw();
  }
  render.convert=inv=>{
    if(inv.collection) return inv;
    const c=catalog(), row=read(inv,c);
    return serialize(inv,[...c.items.values()],row);
  };
  render.snapshot=()=>{
    const c=catalog(), row=read(loadInventory(),c);
    return [...c.items.values()].map(x=>({...x,n:row(x).n})).filter(x=>x.n);
  };
  return render;
})();
