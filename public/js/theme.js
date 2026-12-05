(function initThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;

  const syncAria = () => {
    btn.setAttribute('aria-checked', String(document.documentElement.classList.contains('dark')));
  };
  syncAria();

  btn.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('nara_theme', isDark ? 'dark' : 'light');
    syncAria();
  });
})();
