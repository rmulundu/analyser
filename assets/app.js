document.addEventListener('DOMContentLoaded', () => {
  const menuButton = document.querySelector('[data-menu-toggle]');
  const navigation = document.getElementById('primary-navigation');
  if (menuButton && navigation) {
    const openIcon = menuButton.querySelector('[data-menu-open]');
    const closeIcon = menuButton.querySelector('[data-menu-close]');
    const setMenuOpen = (isOpen) => {
      navigation.classList.toggle('hidden', !isOpen);
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
      openIcon?.classList.toggle('hidden', isOpen);
      closeIcon?.classList.toggle('hidden', !isOpen);
    };

    menuButton.addEventListener('click', () => {
      setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
    });
    navigation.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('a')) {
        setMenuOpen(false);
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuButton.focus();
      }
    });
  }

  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const isPassword = input.getAttribute('type') === 'password';
      input.setAttribute('type', isPassword ? 'text' : 'password');
      btn.setAttribute('aria-label', isPassword ? 'Hide value' : 'Show value');
      const eyeOpen = btn.querySelector('[data-eye-open]');
      const eyeClosed = btn.querySelector('[data-eye-closed]');
      if (eyeOpen && eyeClosed) {
        eyeOpen.classList.toggle('hidden', isPassword);
        eyeClosed.classList.toggle('hidden', !isPassword);
      }
    });
  });

  const provinces = window.ZAMBIA_PROVINCES || {};
  document.querySelectorAll('select[data-province-target]').forEach((provSelect) => {
    const targetId = provSelect.getAttribute('data-province-target');
    const distSelect = targetId ? document.getElementById(targetId) : null;
    if (!distSelect) return;

    const populateDistricts = (provinceName, preferredDistrict) => {
      const list = provinces[provinceName] || [];
      distSelect.innerHTML = '';
      list.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        if (preferredDistrict && preferredDistrict === d) {
          opt.selected = true;
        }
        distSelect.appendChild(opt);
      });
    };

    const initialDistrict = distSelect.getAttribute('data-initial-district') || distSelect.value;
    populateDistricts(provSelect.value, initialDistrict);

    provSelect.addEventListener('change', () => {
      populateDistricts(provSelect.value, '');
    });
  });

  document.querySelectorAll('[data-chart-payload]').forEach((canvas) => {
    if (typeof Chart === 'undefined') return;
    const raw = canvas.getAttribute('data-chart-payload');
    if (!raw) return;
    try {
      const cfg = JSON.parse(raw);
      new Chart(canvas, cfg);
    } catch {
      return;
    }
  });
});
