const Auth = (() => {
  const boot = async () => {
    await API.ready();
    if (API.isAuthenticated()) { location.href = (await API.isAdmin()) ? 'admin/index.html' : 'dashboard.html'; return; }
    const params = new URLSearchParams(location.search);
    const redirect = params.get('redirect');
    if (redirect) document.getElementById('redirect-hint') && (document.getElementById('redirect-hint').style.display = '');
    const form = document.getElementById('auth-form');
    if (!form) return;
    const isSignup = document.body.dataset.mode === 'signup';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();
      if (isSignup) {
        const name = form.name.value.trim();
        const email = form.email.value.trim();
        const password = form.password.value;
        const confirm = form.confirm ? form.confirm.value : password;
        if (name.length < 3) return fieldError('name', 'Enter your full name.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fieldError('email', 'Enter a valid email address.');
        if (password.length < 8) return fieldError('password', 'Password must be at least 8 characters.');
        if (password !== confirm) return fieldError('confirm', 'Passwords do not match.');
        if (!form.terms || !form.terms.checked) return UI.toast('error', 'Please accept the Terms of Service');
        const btn = form.querySelector('button[type=submit]');
        UI.loading(btn, true, 'Creating account…');
        const res = await API.signUp(name, email, password);
        UI.loading(btn, false);
        if (!res.ok) return UI.toast('error', 'Sign up failed', res.error);
        UI.toast('success', 'Welcome to FlowPay, ' + res.user.firstName);
        setTimeout(async () => { location.href = (await API.isAdmin()) ? 'admin/index.html' : 'dashboard.html'; }, 500);
      } else {
        const email = form.email.value.trim();
        const password = form.password.value;
        if (!email) return fieldError('email', 'Enter your email address.');
        if (!password) return fieldError('password', 'Enter your password.');
        const btn = form.querySelector('button[type=submit]');
        UI.loading(btn, true, 'Signing in…');
        const res = await API.signIn(email, password);
        UI.loading(btn, false);
        if (!res.ok) return UI.toast('error', 'Sign in failed', res.error);
        UI.toast('success', 'Welcome back, ' + res.user.firstName);
        const dest = redirect ? redirect : ((await API.isAdmin()) ? 'admin/index.html' : 'dashboard.html');
        setTimeout(() => { location.href = dest; }, 500);
      }
    });

    document.querySelectorAll('.toggle-pw').forEach(btn => {
      btn.addEventListener('click', () => UI.togglePassword(btn));
    });
  };

  const fieldError = (name, msg) => {
    const input = document.querySelector('[name="' + name + '"]');
    const err = document.getElementById('err-' + name);
    if (input) input.classList.add('input-error');
    if (err) { err.textContent = msg; err.classList.add('show'); }
    UI.toast('error', msg);
    return false;
  };
  const clearErrors = () => {
    document.querySelectorAll('.input-error').forEach(i => i.classList.remove('input-error'));
    document.querySelectorAll('.field-error').forEach(e => e.classList.remove('show'));
  };

  return { boot };
})();
