/* Smart AI Resume-Analyzer Django Admin Theme & Polish Script */
(function () {
  var STORAGE_KEY = 'smart_resume_theme';

  function getSavedTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  }

  function applyAdminTheme(mode) {
    var root = document.documentElement;
    var isDark = mode === 'dark';
    if (isDark) {
      root.classList.add('smart-admin-dark');
      document.body.classList.add('smart-admin-dark');
    } else {
      root.classList.remove('smart-admin-dark');
      document.body.classList.remove('smart-admin-dark');
    }
    var icon = document.getElementById('srAdminNavIcon');
    var label = document.getElementById('srAdminNavLabel');
    if (icon) {
      icon.className = isDark ? 'fas fa-moon' : 'fas fa-sun';
      icon.style.color = isDark ? '#FDA4AF' : '#F59E0B';
    }
    if (label) {
      label.textContent = isDark ? 'Dark' : 'Light';
    }
  }

  function injectNavbarThemeToggle() {
    var navRight = document.querySelector('#jazzy-navbar .navbar-nav.ml-auto');
    if (!navRight || document.getElementById('adminNavThemeToggle')) return;

    var li = document.createElement('li');
    li.className = 'nav-item d-flex align-items-center mr-2';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'adminNavThemeToggle';
    btn.className = 'sr-admin-theme-btn';
    btn.title = 'Toggle Light / Dark Theme (Synced with Smart Resume App)';
    btn.innerHTML = '<i id="srAdminNavIcon" class="fas fa-sun" style="color: #F59E0B;"></i><span id="srAdminNavLabel">Light</span>';

    btn.addEventListener('click', function () {
      var next = document.documentElement.classList.contains('smart-admin-dark') ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (e) {}
      applyAdminTheme(next);
    });

    li.appendChild(btn);
    navRight.insertBefore(li, navRight.firstChild);
  }

  function upgradeBrandMark() {
    var logo = document.getElementById('jazzy-logo');
    if (!logo || logo.querySelector('.sr-admin-logo-mark')) return;

    var img = logo.querySelector('img');
    if (img) img.style.display = 'none';

    var mark = document.createElement('span');
    mark.className = 'sr-admin-logo-mark';
    mark.textContent = 'SR';

    var brandText = logo.querySelector('.brand-text');
    if (brandText) {
      brandText.innerHTML = 'Smart AI <small class="sr-admin-brand-sub">Admin Console</small>';
    }

    logo.insertBefore(mark, logo.firstChild);
  }

  function syncThemeFromStorage(e) {
    if (e && e.key === STORAGE_KEY) {
      applyAdminTheme(getSavedTheme());
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    upgradeBrandMark();
    injectNavbarThemeToggle();
    applyAdminTheme(getSavedTheme());
    window.addEventListener('storage', syncThemeFromStorage);
  });
})();
