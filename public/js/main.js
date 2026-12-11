(function () {
  // Page loader finish & internal navigation feedback
  const loader = document.getElementById('page-loader');
  window.addEventListener('DOMContentLoaded', () => {
    if (loader) {
      setTimeout(() => loader.classList.add('is-done'), 180);
    }
  });
  window.addEventListener('pageshow', () => {
    if (loader) loader.classList.add('is-done');
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || !loader) return;
    const href = link.getAttribute('href');
    if (
      href &&
      href.startsWith('/') &&
      !href.startsWith('//') &&
      link.target !== '_blank' &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey
    ) {
      loader.classList.remove('is-done');
    }
  });

  // Theme switcher (cycles light -> dark -> system)
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const current = localStorage.getItem('sakxu_theme_pref') || 'system';
      const next = current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light';
      localStorage.setItem('sakxu_theme_pref', next);
      const resolved =
        next === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : next;
      document.documentElement.setAttribute('data-theme', resolved);
      themeBtn.title = `Theme: ${next}`;
    });
  }

  // Mobile nav drawer
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (mobileBtn && drawer) {
    mobileBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      mobileBtn.setAttribute('aria-expanded', String(open));
      drawer.setAttribute('aria-hidden', String(!open));
    });
  }

  // Scroll animations
  const animated = document.querySelectorAll('[data-animate]');
  if ('IntersectionObserver' in window && animated.length > 0) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    animated.forEach((el) => io.observe(el));
  } else {
    animated.forEach((el) => el.classList.add('is-visible'));
  }

  // Cookie consent
  const cookieBanner = document.getElementById('cookie-banner');
  const cookieAccept = document.getElementById('cookie-accept-btn');
  if (cookieBanner && !localStorage.getItem('sakxu_cookie_consent')) {
    cookieBanner.hidden = false;
  }
  if (cookieAccept && cookieBanner) {
    cookieAccept.addEventListener('click', () => {
      localStorage.setItem('sakxu_cookie_consent', 'accepted');
      cookieBanner.hidden = true;
    });
  }

  function getCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  // Contact forms
  document.querySelectorAll('.js-contact-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fb = form.querySelector('.form-feedback');
      const btn = form.querySelector('button[type="submit"]');
      const payload = Object.fromEntries(new FormData(form).entries());
      btn.disabled = true;
      btn.classList.add('is-loading');
      fb.textContent = 'Sending...';
      try {
        const res = await fetch('/api/public/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to send');
        fb.textContent = data.message || 'Message sent!';
        form.reset();
      } catch (err) {
        fb.textContent = err.message;
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    });
  });

  // Blog comment forms
  document.querySelectorAll('.js-comment-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slug = form.dataset.slug;
      const fb = form.querySelector('.form-feedback');
      const payload = Object.fromEntries(new FormData(form).entries());
      try {
        const res = await fetch(`/api/public/blog/${encodeURIComponent(slug)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed');
        fb.textContent = data.message || 'Submitted!';
        form.reset();
      } catch (err) {
        fb.textContent = err.message;
      }
    });
  });

  // Privacy-friendly analytics beacon
  if (!navigator.doNotTrack || navigator.doNotTrack !== '1') {
    fetch('/api/public/analytics/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
      body: JSON.stringify({ path: window.location.pathname, referrer: document.referrer }),
      keepalive: true,
    }).catch(() => {});
  }
})();
