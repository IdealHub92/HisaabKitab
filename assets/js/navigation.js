(() => {
  const toggle = document.querySelector('.hk-menu-toggle');
  const menu = document.getElementById('hk-primary-nav');
  const narrow = matchMedia('(max-width: 760px)');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
  }

  function syncLayout() {
    if (narrow.matches) {
      toggle.hidden = false;
      const focusWasInMenu = menu.contains(document.activeElement);
      setOpen(false);
      if (focusWasInMenu) toggle.focus();
    } else {
      const focusWasOnToggle = document.activeElement === toggle;
      setOpen(true);
      if (focusWasOnToggle) menu.querySelector('a').focus();
      toggle.hidden = true;
    }
  }

  toggle.addEventListener('click', () => setOpen(menu.hidden));
  toggle.parentElement.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && narrow.matches && !menu.hidden) {
      event.preventDefault();
      setOpen(false);
      toggle.focus();
    }
  });
  narrow.addEventListener('change', syncLayout);
  syncLayout();
})();
