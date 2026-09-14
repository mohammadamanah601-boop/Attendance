const StatusGrid = {
  STATUS_META: {
    active: { label: 'Online', dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300', pulse: true },
    idle: { label: 'Idle', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300', pulse: false },
    offline: { label: 'Offline', dot: 'bg-rose-500', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300', pulse: false },
  },

  init() {
    document.getElementById('status-grid').addEventListener('click', (event) => {
      const button = event.target.closest('[data-send-check]');
      if (button) this.handleSendCheck(button);
    });
  },

  async handleSendCheck(button) {
    const employeeId = button.dataset.sendCheck;
    const employeeName = button.dataset.employeeName;

    button.disabled = true;
    button.textContent = 'Sending…';

    try {
      const { already_pending: alreadyPending } = await Api.sendCheck(employeeId);
      Toast.show(
        alreadyPending
          ? `${employeeName} already has a check pending.`
          : `Check sent to ${employeeName} — prompted within ~15s.`
      );
    } catch (err) {
      Toast.show(err.message);
    } finally {
      button.disabled = false;
      button.textContent = 'Send Check';
    }
  },

  async refresh() {
    const employees = await Api.getEmployees();
    this.render(employees.employees);
    return employees.employees;
  },

  render(employees) {
    const container = document.getElementById('status-grid');
    const emptyState = document.getElementById('status-grid-empty');

    if (!employees.length) {
      container.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');

    container.innerHTML = employees.map((employee) => this.card(employee)).join('');
  },

  card(employee) {
    const meta = this.STATUS_META[employee.computed_status] || this.STATUS_META.offline;
    const dotClasses = `h-2.5 w-2.5 rounded-full ${meta.dot} mt-1 ${meta.pulse ? 'status-dot-pulse' : ''}`;
    const activityLabel = employee.current_activity
      ? `Currently using: <span class="font-medium text-slate-700 dark:text-slate-200">${Utils.escapeHtml(employee.current_activity)}</span>`
      : 'No recent activity reported';

    return `
      <div class="fade-in rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:shadow-md transition-shadow">
        <div class="flex items-start justify-between">
          <div class="flex items-center gap-3 min-w-0">
            <div class="h-10 w-10 shrink-0 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 grid place-items-center text-sm font-semibold">
              ${Utils.escapeHtml(Utils.initials(employee.name))}
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold truncate">${Utils.escapeHtml(employee.name)}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${Utils.escapeHtml(employee.email)}</p>
            </div>
          </div>
          <span class="${dotClasses}"></span>
        </div>

        <p class="mt-3 text-xs text-slate-600 dark:text-slate-300 truncate">${activityLabel}</p>

        <div class="mt-3 flex items-center justify-between text-xs">
          <span class="text-slate-400 dark:text-slate-500">Last seen ${Utils.timeAgo(employee.last_seen_at)}</span>
          <span class="uppercase tracking-wide font-medium text-[10px] px-1.5 py-0.5 rounded ${meta.badge}">${meta.label}</span>
        </div>

        <button data-send-check="${employee.id}" data-employee-name="${Utils.escapeHtml(employee.name)}"
          class="mt-3 w-full text-xs font-medium py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50 disabled:cursor-not-allowed">
          Send Check
        </button>
      </div>
    `;
  },
};
