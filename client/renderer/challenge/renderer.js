const codeEl = document.getElementById('code');
const timerEl = document.getElementById('timer');
const answerEl = document.getElementById('answer');
const feedbackEl = document.getElementById('feedback');
const submitBtn = document.getElementById('submitBtn');

let remainingSeconds = 90;
let countdownHandle = null;

window.challengeApi.onInit(({ code, durationSeconds, buttonPosition }) => {
  codeEl.textContent = code;
  remainingSeconds = durationSeconds;

  // The main process chose this position randomly for this specific
  // pop-up instance — see challengeWindow.js.
  submitBtn.style.left = `${buttonPosition.x}px`;
  submitBtn.style.top = `${buttonPosition.y}px`;

  updateTimerLabel();
  countdownHandle = setInterval(() => {
    remainingSeconds -= 1;
    updateTimerLabel();
    if (remainingSeconds <= 0) {
      clearInterval(countdownHandle);
      // This only freezes the on-screen display. The real 90-second
      // deadline is enforced independently by the main process, which
      // will close this window and report "missed" on its own timer.
      disableForm();
    }
  }, 1000);
});

function updateTimerLabel() {
  timerEl.textContent = `${Math.max(remainingSeconds, 0)}s remaining`;
}

function disableForm() {
  answerEl.disabled = true;
  submitBtn.disabled = true;
}

async function handleSubmit() {
  const value = answerEl.value.trim();

  if (value.length !== 4) {
    feedbackEl.textContent = 'Enter the full 4-digit code.';
    feedbackEl.className = 'feedback error';
    return;
  }

  submitBtn.disabled = true;
  const { correct } = await window.challengeApi.submit(value);

  if (correct) {
    clearInterval(countdownHandle);
    feedbackEl.textContent = 'Verified — thank you!';
    feedbackEl.className = 'feedback success';
    disableForm();
    // The main process now captures a screenshot, reports success to the
    // API, and closes this window shortly.
  } else {
    feedbackEl.textContent = 'Incorrect code, try again.';
    feedbackEl.className = 'feedback error';
    submitBtn.disabled = false;
  }
}

submitBtn.addEventListener('click', handleSubmit);
answerEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSubmit();
});
