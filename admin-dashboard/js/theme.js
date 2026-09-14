const Theme = {
  init() {
    const saved = localStorage.getItem('tracker_theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.apply(saved === 'dark' || (!saved && prefersDark));

    document.getElementById('theme-toggle').addEventListener('click', () => {
      this.apply(!document.documentElement.classList.contains('dark'));
    });
  },

  apply(isDark) {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('tracker_theme', isDark ? 'dark' : 'light');
    document.getElementById('icon-sun').classList.toggle('hidden', !isDark);
    document.getElementById('icon-moon').classList.toggle('hidden', isDark);
  },
};
