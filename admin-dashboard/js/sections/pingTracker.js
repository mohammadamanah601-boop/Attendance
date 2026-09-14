const PingTracker = {
  async refresh() {
    const { pings_summary: rows } = await Api.getPingsHistory();
    this.render(rows);
  },

  render(rows) {
    const container = document.getElementById('ping-tracker-list');
    const emptyState = document.getElementById('ping-tracker-empty');

    if (!rows.length) {
      container.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');

    // Worst compliance first so problems surface immediately; employees
    // with zero pings so far (null rate) sink to the bottom instead of
    // being mistaken for a 0% score.
    const sorted = [...rows].sort((a, b) => {
      const rateA = a.success_rate_percent === null ? Infinity : Number(a.success_rate_percent);
      const rateB = b.success_rate_percent === null ? Infinity : Number(b.success_rate_percent);
      return rateA - rateB;
    });

    container.innerHTML = sorted.map((row) => this.row(row)).join('');
  },

  row(row) {
    const total = Number(row.total_pings);
    const success = Number(row.success_count);
    const missed = Number(row.missed_count);
    const failed = Number(row.failed_count);

    if (total === 0) {
      return `
        <div class="fade-in">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-sm font-medium">${Utils.escapeHtml(row.name)}</span>
            <span class="text-xs text-slate-400">No checks yet</span>
          </div>
          <div class="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800"></div>
        </div>
      `;
    }

    const successPct = (success / total) * 100;
    const missedPct = (missed / total) * 100;
    const failedPct = (failed / total) * 100;

    const parts = [];
    if (missed > 0) parts.push(`${missed} missed`);
    if (failed > 0) parts.push(`${failed} failed`);
    const suffix = parts.length ? ` — ${parts.join(', ')}` : '';

    const rateColor =
      successPct >= 80 ? 'text-emerald-600 dark:text-emerald-400'
      : successPct >= 50 ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

    return `
      <div class="fade-in">
        <div class="flex items-center justify-between mb-1.5 gap-3">
          <div class="min-w-0 text-sm">
            <span class="font-medium">${Utils.escapeHtml(row.name)}</span>
            <span class="text-slate-400 dark:text-slate-500">: ${success}/${total} responded${suffix}</span>
          </div>
          <span class="text-xs font-semibold shrink-0 ${rateColor}">${Number(row.success_rate_percent)}%</span>
        </div>
        <div class="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          <div style="width:${successPct}%" class="bg-emerald-500 h-full" title="${success} success"></div>
          <div style="width:${missedPct}%" class="bg-rose-500 h-full" title="${missed} missed"></div>
          <div style="width:${failedPct}%" class="bg-amber-500 h-full" title="${failed} failed"></div>
        </div>
      </div>
    `;
  },
};
