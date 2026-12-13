import * as api from '../services/api.js';

  const els = {
    activeBanner: document.getElementById('active-session-banner'),
    form: document.getElementById('admin-login-form'),
    identifier: document.getElementById('identifier'),
    password: document.getElementById('password-input'),
    remember: document.getElementById('remember-device'),
    togglePwdBtn: document.getElementById('toggle-password-btn'),
    eyeIcon: document.getElementById('eye-icon'),
    forgotBtn: document.getElementById('forgot-password-btn'),
    forgotInfo: document.getElementById('forgot-password-info'),
    errorBox: document.getElementById('login-error'),
    errorText: document.getElementById('login-error-text'),
    submitBtn: document.getElementById('submit-btn'),
  };

  function showError(message) {
    if (!message) {
      els.errorBox.classList.add('hidden');
      els.errorBox.classList.remove('flex');
      els.errorText.textContent = '';
      return;
    }
    els.errorText.textContent = message;
    els.errorBox.classList.remove('hidden');
    els.errorBox.classList.add('flex');
  }

  function togglePasswordVisibility() {
    const isPassword = els.password.type === 'password';
    els.password.type = isPassword ? 'text' : 'password';
    els.eyeIcon.textContent = isPassword ? 'visibility_off' : 'visibility';
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    showError('');

    const originalHtml = els.submitBtn.innerHTML;
    els.submitBtn.disabled = true;
    els.submitBtn.classList.add('opacity-80', 'cursor-wait');
    els.submitBtn.innerHTML = `
      <span class="inline-block animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span>
      <span>Memverifikasi...</span>
    `;

    try {
      await api.loginAdmin({
        identifier: els.identifier.value,
        password: els.password.value,
        remember: els.remember.checked,
      });
      globalThis.location.href = './dashboard.html';
    } catch (err) {
      showError(err.message || 'Login gagal. Periksa kembali kredensial Anda.');
      els.password.focus();
      els.submitBtn.disabled = false;
      els.submitBtn.classList.remove('opacity-80', 'cursor-wait');
      els.submitBtn.innerHTML = originalHtml;
    }
  }

  function init() {
    if (api.isAdminAuthenticated()) {
      els.activeBanner?.classList.remove('hidden');
      els.activeBanner?.classList.add('flex');
    }

    els.togglePwdBtn?.addEventListener('click', togglePasswordVisibility);
    els.forgotBtn?.addEventListener('click', () => {
      els.forgotInfo?.classList.toggle('hidden');
    });
    els.identifier?.addEventListener('input', () => showError(''));
    els.password?.addEventListener('input', () => showError(''));
    els.form?.addEventListener('submit', handleLoginSubmit);
  }

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
