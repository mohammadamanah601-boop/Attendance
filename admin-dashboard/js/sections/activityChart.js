const ActivityChart = {
  COLORS: ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#ec4899', '#84cc16', '#14b8a6', '#f97316'],

  chartInstance: null,
  knownEmployeeIds: new Set(),

  init() {
    document.getElementById('activity-employee-filter').addEventListener('change', () => this.refresh());
    document.getElementById('activity-range-filter').addEventListener('change', () => this.refresh());
  },

  // Called by main.js whenever the employee list is (re)loaded, so the
  // filter dropdown stays in sync without a separate network request.
  populateEmployeeFilter(employees) {
    const select = document.getElementById('activity-employee-filter');
    const currentIds = new Set(employees.map((e) => String(e.id)));
    if (currentIds.size === this.knownEmployeeIds.size && [...currentIds].every((id) => this.knownEmployeeIds.has(id))) {
      return; // nothing changed, don't disturb the user's current selection
    }
    this.knownEmployeeIds = currentIds;

    const selected = select.value;
    select.innerHTML =
      '<option value="">All employees</option>' +
      employees.map((e) => `<option value="${e.id}">${Utils.escapeHtml(e.name)}</option>`).join('');
    select.value = currentIds.has(selected) ? selected : '';
  },

  async refresh() {
    const hours = document.getElementById('activity-range-filter').value;
    const employeeId = document.getElementById('activity-employee-filter').value || null;

    const { breakdown } = await Api.getActivitySummary(hours, employeeId);
    this.render(breakdown);
  },

  render(breakdown) {
    const canvas = document.getElementById('activity-chart');
    const emptyState = document.getElementById('activity-chart-empty');
    const legend = document.getElementById('activity-legend');

    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }

    if (!breakdown.length) {
      emptyState.classList.remove('hidden');
      legend.innerHTML = '';
      return;
    }
    emptyState.classList.add('hidden');

    const colors = breakdown.map((_, i) => this.COLORS[i % this.COLORS.length]);

    this.chartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: breakdown.map((row) => row.active_app_name),
        datasets: [{
          data: breakdown.map((row) => row.percent),
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: document.documentElement.classList.contains('dark') ? '#0f172a' : '#ffffff',
        }],
      },
      options: {
        cutout: '65%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.parsed}%` } },
        },
      },
    });

    legend.innerHTML = breakdown
      .map((row, i) => this.legendRow(row, colors[i]))
      .join('');
  },

  legendRow(row, color) {
    return `
      <div class="fade-in">
        <div class="flex items-center justify-between text-sm mb-1">
          <span class="flex items-center gap-2 min-w-0">
            <span class="h-2.5 w-2.5 rounded-full shrink-0" style="background:${color}"></span>
            <span class="truncate">${Utils.escapeHtml(row.active_app_name)}</span>
          </span>
          <span class="font-medium text-slate-500 dark:text-slate-400 shrink-0">${row.percent}%</span>
        </div>
        <div class="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div class="h-full rounded-full" style="width:${row.percent}%; background:${color}"></div>
        </div>
      </div>
    `;
  },
};
