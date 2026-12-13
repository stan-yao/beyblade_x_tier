// Give the active detail first access to the network; warm only the next few cards.
const pictureQueue = (() => {
  const upcoming = new Set();
  const warmed = new Set();
  let scheduled = false;
  let busy = false;
  const canWarm = () => !document.hidden && !document.querySelector('dialog[open], .vault-page.active, .share-page.active') &&
    !navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType || '');

  function warm() {
    scheduled = false;
    if (busy || !canWarm()) return;
    const next = Array.from(upcoming).find(img => img.isConnected && img.dataset.preview &&
      !warmed.has(img.dataset.preview) && img.getBoundingClientRect().top >= innerHeight);
    if (!next) return;
    const preload = new Image();
    busy = true;
    preload.fetchPriority = 'low';
    preload.onload = preload.onerror = () => { busy = false; schedule(); };
    warmed.add(next.dataset.preview);
    preload.src = next.dataset.preview;
  }
  function schedule() {
    if (scheduled || busy || !canWarm()) return;
    scheduled = true;
    if (window.requestIdleCallback) requestIdleCallback(warm);
    else setTimeout(warm, 350);
  }
  const near = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) upcoming.add(target);
      else upcoming.delete(target);
    }
    schedule();
  }, {rootMargin:'0px 0px 220px'});
  const visible = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || !target.dataset.preview) continue;
      target.fetchPriority = 'high';
      target.src = target.dataset.preview;
      delete target.dataset.preview;
      upcoming.delete(target);
      visible.unobserve(target);
      near.unobserve(target);
    }
  }, {rootMargin:'80px'});

  return {
    reset() { near?.disconnect(); visible?.disconnect(); upcoming.clear(); },
    load(img, url, index) {
      if (!visible || index < 9) {
        img.loading = index < 9 ? 'eager' : 'lazy';
        img.fetchPriority = index < 6 ? 'high' : 'auto';
        img.src = url;
      } else {
        img.dataset.preview = url;
        visible.observe(img);
        near.observe(img);
      }
    }
  };
})();

function previewAttrs(url, primary = false) {
  const local = thumbnails[url];
  const priority = primary ? 'fetchpriority="high" loading="eager"' : 'fetchpriority="low" loading="lazy"';
  return `${priority} decoding="async" data-preview-image src="${local || url}"${local ? ' data-original="' + url + '"' : ''}`;
}

document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.hasAttribute('data-preview-image')) return;
  if (image.dataset.original) {
    const url = image.dataset.original;
    delete image.dataset.original;
    image.src = url;
  } else {
    image.removeAttribute('data-preview-image');
    image.src='thumbs/logo.webp';
  }
}, true);
