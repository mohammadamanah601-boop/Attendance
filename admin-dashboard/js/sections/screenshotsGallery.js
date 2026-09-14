const ScreenshotsGallery = {
  STATUS_BADGE: {
    success: 'bg-emerald-500/90 text-white',
    missed: 'bg-rose-500/90 text-white',
    failed: 'bg-amber-500/90 text-white',
  },

  page: 1,
  limit: 12,
  totalPages: 1,
  items: [],

  init() {
    document.getElementById('screenshot-load-more').addEventListener('click', () => this.loadMore());

    document.getElementById('screenshot-grid').addEventListener('click', (event) => {
      const card = event.target.closest('[data-lightbox]');
      if (card) this.openLightbox(card.dataset.image, card.dataset.caption);
    });

    document.getElementById('lightbox-close').addEventListener('click', () => this.closeLightbox());
    document.getElementById('lightbox').addEventListener('click', (event) => {
      if (event.target.id === 'lightbox') this.closeLightbox();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.closeLightbox();
    });
  },

  async refresh() {
    this.page = 1;
    const data = await Api.getScreenshots(this.page, this.limit);
    this.items = data.screenshots;
    this.totalPages = data.pagination.total_pages;
    this.render();
  },

  async loadMore() {
    if (this.page >= this.totalPages) return;
    this.page += 1;
    const data = await Api.getScreenshots(this.page, this.limit);
    this.items = this.items.concat(data.screenshots);
    this.render();
  },

  render() {
    const container = document.getElementById('screenshot-grid');
    const emptyState = document.getElementById('screenshot-grid-empty');
    const loadMoreBtn = document.getElementById('screenshot-load-more');

    emptyState.classList.toggle('hidden', this.items.length > 0);
    loadMoreBtn.classList.toggle('hidden', this.page >= this.totalPages);

    container.innerHTML = this.items.map((shot) => this.card(shot)).join('');
  },

  card(shot) {
    const url = Api.resolveAssetUrl(shot.screenshot_url);
    const badgeClass = this.STATUS_BADGE[shot.response_status] || 'bg-slate-500/90 text-white';
    const caption = `${shot.employee_name} — ${Utils.formatDateTime(shot.triggered_at)}`;

    return `
      <div class="screenshot-card fade-in relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-video cursor-pointer"
           data-lightbox data-image="${Utils.escapeHtml(url)}" data-caption="${Utils.escapeHtml(caption)}">
        <img src="${Utils.escapeHtml(url)}" alt="Screenshot from ${Utils.escapeHtml(shot.employee_name)}" loading="lazy" class="w-full h-full object-cover" />
        <div class="overlay absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 pt-6">
          <p class="text-white text-xs font-medium truncate">${Utils.escapeHtml(shot.employee_name)}</p>
          <div class="flex items-center justify-between mt-1">
            <span class="text-white/70 text-[11px]">${Utils.formatDateTime(shot.triggered_at)}</span>
            <span class="text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${badgeClass}">${shot.response_status}</span>
          </div>
        </div>
      </div>
    `;
  },

  openLightbox(imageUrl, caption) {
    document.getElementById('lightbox-image').src = imageUrl;
    document.getElementById('lightbox-caption').textContent = caption;
    document.getElementById('lightbox').classList.remove('hidden');
  },

  closeLightbox() {
    document.getElementById('lightbox').classList.add('hidden');
    document.getElementById('lightbox-image').src = '';
  },
};
