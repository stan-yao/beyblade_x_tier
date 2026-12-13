let detailOrigin = null;

// Retain the previous dialog's DOM, including the variant and horizontal scroll.
function showDetail(dialog, title, item, source) {
  if (!detailStack.length) {
    detailOrigin = { x: scrollX, y: scrollY, focus: document.activeElement, restoration: history.scrollRestoration };
    history.scrollRestoration = 'manual';
    document.documentElement.classList.add('viewing-detail');
  }
  dialog.setAttribute('aria-label', title);
  const box = dialog.querySelector('.modal-box');
  const toolbar = document.createElement('div');
  toolbar.className = 'detail-toolbar';
  const back = box.querySelector('.modal-back');
  if (back) {
    back.setAttribute('aria-label', '返回上一層');
    toolbar.append(back);
  }
  const label = document.createElement('strong');
  label.tabIndex = -1;
  label.setAttribute('autofocus', '');
  label.textContent = title;
  const close = box.querySelector('.modal-close');
  close.setAttribute('aria-label', '關閉詳情');
  toolbar.append(label);
  const url=item?itemURL(item,source):null;
  if(url){
    toolbar.classList.add('with-share');
    toolbar.append(shareControl(item,url));
  }
  toolbar.append(close);
  const content = document.createElement('div');
  content.className = 'detail-body';
  content.append(...box.childNodes);
  box.append(toolbar, content);
  dialog.addEventListener('cancel', e => { e.preventDefault(); goBackModal(); });
  detailStack.at(-1)?.setAttribute('inert', '');
  document.body.append(dialog);
  detailStack.push(dialog);
  dialog.showModal();
  if(!replayingDetail) history.pushState({ beyDetail: detailStack.length }, '',url||location.href);
}

function closeModal() {
  if (detailStack.length) history.go(-detailStack.length);
}

function goBackModal() {
  if (detailStack.length) history.back();
}

window.addEventListener('popstate', event => {
  const depth = event.state?.beyDetail || 0;
  if(depth>detailStack.length){
    replayingDetail=true;
    try{openLinkedItem()}finally{replayingDetail=false}
    return;
  }
  if (!detailStack.length) return;
  while (detailStack.length > depth) {
    const dialog = detailStack.pop();
    dialog.close();
    dialog.remove();
  }
  if (detailStack.length) {
    detailStack.at(-1).removeAttribute('inert');
    detailStack.at(-1).querySelector('.modal-close').focus({preventScroll:true});
  } else {
    document.documentElement.classList.remove('viewing-detail');
    detailOrigin.focus?.focus({ preventScroll: true });
    window.scrollTo(detailOrigin.x, detailOrigin.y);
    history.scrollRestoration = detailOrigin.restoration;
    detailOrigin = null;
  }
});
