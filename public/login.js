const STORAGE_KEY = 'claude_cowork_workspace_v1';
const AUTH_KEY = 'inera_auth_session';
const BACKEND_URL_KEY = 'inera_backend_url';
const DEFAULT_GITHUB_BACKEND_URL = 'https://affiliated-influenced-updating-universities.trycloudflare.com';

try {
  const params = new URLSearchParams(window.location.search);
  const backendParam = (params.get('backend') || params.get('api') || '').trim();
  if (backendParam) {
    if (backendParam.toLowerCase() === 'reset' || backendParam.toLowerCase() === 'local') {
      localStorage.removeItem(BACKEND_URL_KEY);
    } else {
      localStorage.setItem(BACKEND_URL_KEY, backendParam.replace(/\/+$/, ''));
    }
  } else {
    const existing = (localStorage.getItem(BACKEND_URL_KEY) || '').trim();
    if (existing && existing.includes('.trycloudflare.com') && existing !== DEFAULT_GITHUB_BACKEND_URL) {
      localStorage.setItem(BACKEND_URL_KEY, DEFAULT_GITHUB_BACKEND_URL);
    }
  }
} catch {
  // Ignore URL/storage errors
}

const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const rememberInput = document.getElementById('remember');
const emailErr = document.getElementById('email-err');
const passwordErr = document.getElementById('password-err');
const loginError = document.getElementById('login-error');
const submitBtn = document.getElementById('submit-btn');
const togglePwdBtn = document.getElementById('toggle-pwd-btn');
const guestBtn = document.getElementById('guest-btn');
const forgotBtn = document.getElementById('forgot-btn');
const resetDialog = document.getElementById('reset-dialog');
const resetEmailInput = document.getElementById('reset-email');
const toastRegion = document.getElementById('toast-region');

/* Safari closedby="any" fallback */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

function showToast(text) {
  const item = document.createElement('div');
  item.className = 'toast-item';
  item.textContent = text;
  toastRegion.appendChild(item);
  setTimeout(() => item.remove(), 2600);
}

function formatDisplayName(email) {
  const local = String(email || '').split('@')[0] || 'Sunil Rawat';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function saveSessionAndEnter(email, displayName) {
  try {
    const sessionPayload = {
      email,
      name: displayName,
      remember: rememberInput.checked,
      signedInAt: Date.now(),
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(sessionPayload));

    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    existing.settings = {
      ...(existing.settings || {}),
      userName: displayName,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
  window.location.href = './index.html';
}

/* Password Visibility Toggle */
togglePwdBtn.addEventListener('click', () => {
  const showing = passwordInput.type === 'text';
  passwordInput.type = showing ? 'password' : 'text';
  togglePwdBtn.setAttribute('aria-pressed', String(!showing));
  togglePwdBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  togglePwdBtn.querySelector('.icon-eye').hidden = !showing;
  togglePwdBtn.querySelector('.icon-eye-off').hidden = showing;
  passwordInput.focus();
});

/* Validation helpers (validate on blur, clear on input) */
let emailTouched = false;
let pwdTouched = false;

function validateEmail() {
  const val = emailInput.value.trim();
  if (!val) {
    emailErr.textContent = 'Enter your work email address.';
    emailInput.setAttribute('aria-invalid', 'true');
    return false;
  }
  if (!emailInput.checkValidity()) {
    emailErr.textContent = 'Enter a valid email address (for example, name@inera.ag).';
    emailInput.setAttribute('aria-invalid', 'true');
    return false;
  }
  emailErr.textContent = '';
  emailInput.removeAttribute('aria-invalid');
  return true;
}

function validatePassword() {
  const val = passwordInput.value;
  if (!val) {
    passwordErr.textContent = 'Enter your password.';
    passwordInput.setAttribute('aria-invalid', 'true');
    return false;
  }
  if (val.length < 6) {
    passwordErr.textContent = 'Password must be at least 6 characters.';
    passwordInput.setAttribute('aria-invalid', 'true');
    return false;
  }
  passwordErr.textContent = '';
  passwordInput.removeAttribute('aria-invalid');
  return true;
}

emailInput.addEventListener('blur', () => {
  emailTouched = true;
  if (emailInput.value.trim()) validateEmail();
});
emailInput.addEventListener('input', () => {
  loginError.hidden = true;
  if (emailTouched || emailInput.getAttribute('aria-invalid') === 'true') {
    validateEmail();
  }
});

passwordInput.addEventListener('blur', () => {
  pwdTouched = true;
  if (passwordInput.value) validatePassword();
});
passwordInput.addEventListener('input', () => {
  loginError.hidden = true;
  if (pwdTouched || passwordInput.getAttribute('aria-invalid') === 'true') {
    validatePassword();
  }
});

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const okEmail = validateEmail();
  const okPwd = validatePassword();

  if (!okEmail) {
    emailInput.focus();
    return;
  }
  if (!okPwd) {
    passwordInput.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Signing in...';
  const email = emailInput.value.trim();
  const displayName = formatDisplayName(email);
  setTimeout(() => saveSessionAndEnter(email, displayName), 280);
});

guestBtn.addEventListener('click', () => {
  saveSessionAndEnter('sunil@inera.ag', 'Sunil Rawat');
});

forgotBtn.addEventListener('click', () => {
  resetEmailInput.value = emailInput.value.trim();
  resetDialog.showModal();
});

document.getElementById('close-reset-x').addEventListener('click', () => resetDialog.close());

resetDialog.addEventListener('close', () => {
  if (resetDialog.returnValue === 'send') {
    const email = resetEmailInput.value.trim();
    if (email) {
      showToast(`Reset link queued for ${email}`);
    }
  }
  resetDialog.returnValue = '';
});
