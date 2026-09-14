const passwordEl = document.getElementById('password');
const errorEl = document.getElementById('error');
const confirmBtn = document.getElementById('confirmBtn');
const cancelBtn = document.getElementById('cancelBtn');

async function confirmQuit() {
  const { correct } = await window.quitApi.submit(passwordEl.value);
  if (!correct) {
    errorEl.textContent = 'Incorrect password.';
    passwordEl.value = '';
    passwordEl.focus();
  }
  // On success the main process closes this window and quits the app.
}

confirmBtn.addEventListener('click', confirmQuit);
cancelBtn.addEventListener('click', () => window.close());
passwordEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') confirmQuit();
});
