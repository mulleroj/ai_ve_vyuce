(function () {
  function init() {
    const header = document.querySelector('[data-site-header]');
    if (!header || header.hasAttribute('data-navigation-ready')) return;

    const menu = header.querySelector('[data-site-navigation]');
    const toggle = header.querySelector('.global-menu-toggle');
    const search = header.querySelector('.global-search');
    const searchToggle = search.querySelector('summary');
    const desktop = window.matchMedia('(min-width: 1200px)');

    function setMenu(open) {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Zavřít navigaci' : 'Otevřít navigaci');
      if (!open) menu.querySelectorAll('details[open]').forEach((item) => { item.open = false; });
    }

    toggle.addEventListener('click', () => {
      search.open = false;
      setMenu(!menu.classList.contains('is-open'));
    });
    search.addEventListener('toggle', () => {
      if (!search.open) return;
      setMenu(false);
    });
    desktop.addEventListener('change', () => {
      const restoreFocus = !desktop.matches && menu.contains(document.activeElement);
      setMenu(false);
      if (restoreFocus) toggle.focus();
    });
    header.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (search.open) {
        search.open = false;
        searchToggle.focus();
      } else {
        const openArea = menu.querySelector('details[open]');
        if (openArea && menu.contains(event.target)) {
          openArea.open = false;
          openArea.querySelector('summary').focus();
        } else if (menu.classList.contains('is-open')) {
          setMenu(false);
          toggle.focus();
        } else {
          return;
        }
      }
      event.preventDefault();
    });
    document.addEventListener('click', (event) => {
      if (search.open && !search.contains(event.target)) search.open = false;
      if (!header.contains(event.target)) setMenu(false);
    });
    header.setAttribute('data-navigation-ready', '');
    document.documentElement.classList.add('js');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
