// Registration tokens are single-use and the backend nulls them out once
// redeemed, so it never exposes them again after creation. This session-only
// list is the admin's one chance to copy each token — same UX pattern as
// most API-key generators.
const EmployeeManagement = {
  tokens: [], // { name, email, registration_token, created_at }

  init() {
    const form = document.getElementById('add-employee-form');
    form.addEventListener('submit', (event) => this.handleSubmit(event));

    document.getElementById('token-list').addEventListener('click', (event) => {
      const button = event.target.closest('[data-copy-token]');
      if (!button) return;
      navigator.clipboard.writeText(button.dataset.copyToken).then(() => {
        Toast.show('Token copied to clipboard.');
      });
    });
  },

  async handleSubmit(event) {
    event.preventDefault();

    const nameInput = document.getElementById('employee-name');
    const emailInput = document.getElementById('employee-email');
    const submitBtn = document.getElementById('add-employee-submit');
    const errorEl = document.getElementById('add-employee-error');

    errorEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Generating…';

    try {
      const { employee } = await Api.generateToken(nameInput.value.trim(), emailInput.value.trim());
      this.tokens.unshift(employee);
      this.renderTokens();
      nameInput.value = '';
      emailInput.value = '';
      Toast.show(`Token generated for ${employee.name}.`);
      if (typeof StatusGrid !== 'undefined') StatusGrid.refresh().catch(() => {});
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Generate Registration Token';
    }
  },

  renderTokens() {
    const container = document.getElementById('token-list');
    const emptyState = document.getElementById('token-list-empty');

    emptyState.classList.toggle('hidden', this.tokens.length > 0);
    container.innerHTML = this.tokens.map((employee) => this.tokenCard(employee)).join('');
  },

  tokenCard(employee) {
    const token = Utils.escapeHtml(employee.registration_token);
    return `
      <div class="fade-in rounded-lg border border-slate-200 dark:border-slate-800 p-3">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-sm font-medium truncate">${Utils.escapeHtml(employee.name)}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">${Utils.escapeHtml(employee.email)}</p>
          </div>
          <button data-copy-token="${token}"
            class="shrink-0 text-xs font-medium px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition">
            Copy
          </button>
        </div>
        <code class="mt-2 block text-xs bg-slate-100 dark:bg-slate-800 rounded px-2 py-1.5 overflow-x-auto whitespace-nowrap">${token}</code>
      </div>
    `;
  },
};
