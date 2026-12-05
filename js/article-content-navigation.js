(() => {
  const navigation = document.querySelector('.article-content-navigation');
  if (!navigation) return;

  const summary = navigation.querySelector('summary');
  const desktopQuery = window.matchMedia('(min-width: 961px)');

  const syncDisclosure = () => {
    if (desktopQuery.matches) {
      navigation.open = true;
      summary.tabIndex = -1;
      summary.setAttribute('aria-disabled', 'true');
    } else {
      summary.removeAttribute('tabindex');
      summary.removeAttribute('aria-disabled');
    }
  };

  summary.addEventListener('click', event => {
    if (desktopQuery.matches) event.preventDefault();
  });

  navigation.addEventListener('toggle', () => {
    if (desktopQuery.matches && !navigation.open) navigation.open = true;
  });

  if (typeof desktopQuery.addEventListener === 'function') {
    desktopQuery.addEventListener('change', syncDisclosure);
  } else {
    desktopQuery.addListener(syncDisclosure);
  }
  syncDisclosure();

  if (!('IntersectionObserver' in window)) return;

  const links = Array.from(navigation.querySelectorAll('a[href^="#"]'));
  const items = links.map(link => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(item => item.heading);

  if (!items.length) return;

  const setCurrent = item => {
    for (const candidate of items) {
      if (candidate === item) {
        candidate.link.classList.add('is-current');
        candidate.link.setAttribute('aria-current', 'location');
      } else {
        candidate.link.classList.remove('is-current');
        candidate.link.removeAttribute('aria-current');
      }
    }
  };

  const scroller = document.scrollingElement;
  let anchor = null;
  let reachedAnchor = false;
  let previousScrollY = window.scrollY;

  const selectAnchor = item => {
    anchor = item;
    reachedAnchor = false;
    previousScrollY = window.scrollY;
    if (anchor) setCurrent(anchor);
  };

  const findHashTarget = () => items.find(item => item.link.hash === location.hash);

  navigation.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href^="#"]');
    const item = items.find(candidate => candidate.link === link);
    if (item) selectAnchor(item);
  });

  selectAnchor(findHashTarget());
  if (!anchor) setCurrent(items[0]);

  const updateCurrent = () => {
    if (anchor) {
      const scrollY = window.scrollY;
      const margin = parseFloat(getComputedStyle(anchor.heading).scrollMarginTop) || 0;
      const padding = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
      const target = scrollY + anchor.heading.getBoundingClientRect().top - margin - padding;
      const destination = Math.max(0, Math.min(target, scroller.scrollHeight - scroller.clientHeight));
      const distance = Math.abs(scrollY - destination);
      const approaching = Math.abs(previousScrollY - destination) >= distance;
      previousScrollY = scrollY;

      // Preserve the explicit choice during the native jump and at its final position,
      // including when the document end prevents the heading from reaching its offset.
      if (distance <= 1) {
        reachedAnchor = true;
        return;
      }
      if (!reachedAnchor && approaching) return;
      anchor = null;
    }

    const marker = Math.min(window.innerHeight * 0.34, 240);
    const passed = items.filter(item => item.heading.getBoundingClientRect().top <= marker);
    setCurrent(passed[passed.length - 1] || items[0]);
  };

  let updateScheduled = false;
  const scheduleCurrent = () => {
    if (updateScheduled) return;
    updateScheduled = true;
    window.requestAnimationFrame(() => {
      updateScheduled = false;
      updateCurrent();
    });
  };

  window.addEventListener('hashchange', () => {
    selectAnchor(findHashTarget());
    scheduleCurrent();
  });
  window.addEventListener('scroll', scheduleCurrent, { passive: true });
  window.addEventListener('resize', scheduleCurrent, { passive: true });

  const observer = new IntersectionObserver(scheduleCurrent, {
    rootMargin: '-18% 0px -66% 0px',
    threshold: 0
  });
  for (const item of items) observer.observe(item.heading);
})();
