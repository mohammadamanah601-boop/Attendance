const Toast = {
  handle: null,

  show(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this.handle);
    this.handle = setTimeout(() => el.classList.add('hidden'), 2200);
  },
};
