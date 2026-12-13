(() => {
  const mobile = matchMedia('(max-width: 600px)');
  const header = document.querySelector('header');
  const folds = header.querySelectorAll('.fold');
  function setCompact(compact) {
    if (header.classList.contains('compact') === compact) return;
    header.classList.toggle('compact', compact);
    folds.forEach(section => { section.inert = compact; });
  }

  function onScroll() {
    if (!mobile.matches || scrollY <= 0) return setCompact(false);
    // Keep short result pages stable when folding would remove the scrollbar.
    if (scrollY >= 64 && document.documentElement.scrollHeight - innerHeight > 300)
      setCompact(true);
  }

  addEventListener('scroll', onScroll, { passive: true });
  mobile.addEventListener('change', onScroll);
  onScroll();
})();
