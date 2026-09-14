const tokenInput = document.getElementById('token');
const submitBtn = document.getElementById('submit');
const errorEl = document.getElementById('error');

async function submit() {
  const token = tokenInput.value.trim();
  errorEl.textContent = '';

  if (!token) {
    errorEl.textContent = 'Please enter a registration token.';
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Registering...';

  const result = await window.registerApi.submit(token);

  if (!result.success) {
    errorEl.textContent = result.message || 'Registration failed.';
    submitBtn.disabled = false;
    submitBtn.textContent = 'Register Device';
  }
  // On success the main process closes this window itself.
}

submitBtn.addEventListener('click', submit);
tokenInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') submit();
});
