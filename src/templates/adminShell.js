import { escapeHtml } from '../services/markdown.js';

export function renderAdminLoginHtml() {
  return `<!DOCTYPE html>
<html lang="en" data-admin-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Admin Login — Sakxu Portfolio CMS</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/admin.css?v=3" />
</head>
<body class="admin-login-body">
  <main class="login-card">
    <div class="login-head">
      <span class="brand-dot"></span>
      <h1>Sakxu CMS</h1>
    </div>
    <p class="muted">Sign in to manage your portfolio, pages, and settings.</p>
    <form id="login-form" class="admin-form">
      <label>Email or Username
        <input type="text" id="login-id" required autocomplete="username" />
      </label>
      <label>Password
        <input type="password" id="login-pw" required autocomplete="current-password" />
      </label>
      <label id="totp-wrap" style="display:none">Two-Factor Code (or Recovery Code)
        <input type="text" id="login-totp" autocomplete="one-time-code" placeholder="123456" />
      </label>
      <button type="submit" class="btn btn-primary" style="width:100%">Sign In</button>
      <div id="login-msg" class="form-msg"></div>
    </form>
    <div class="oauth-row">
      <a href="/api/auth/oauth/google" class="btn btn-secondary btn-sm">Google</a>
      <a href="/api/auth/oauth/discord" class="btn btn-secondary btn-sm">Discord</a>
      <button type="button" id="forgot-btn" class="btn-link">Forgot password?</button>
    </div>
    <p style="margin-top:1.5rem;font-size:.85rem"><a href="/" class="muted">&larr; Back to Website</a></p>
  </main>
  <script>
    function getCookie(n){ const m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)')); return m?decodeURIComponent(m[1]):''; }
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('login-msg');
      msg.textContent = '';
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
          body: JSON.stringify({
            identifier: document.getElementById('login-id').value,
            password: document.getElementById('login-pw').value,
            totpCode: document.getElementById('login-totp').value || undefined,
          }),
        });
        const data = await res.json();
        if (data.requires2FA) {
          document.getElementById('totp-wrap').style.display = 'block';
          msg.textContent = 'Enter your 6-digit 2FA code.';
          return;
        }
        if (!res.ok) throw new Error(data.error || 'Login failed');
        window.location.href = '/admin';
      } catch (err) {
        msg.textContent = err.message;
        msg.className = 'form-msg err';
      }
    });
    document.getElementById('forgot-btn').addEventListener('click', async () => {
      const email = prompt('Enter your account email for a password reset link:');
      if (!email) return;
      const res = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      alert(data.message || 'Check your email.');
    });
  </script>
</body>
</html>`;
}

export function renderAdminHtml(user) {
  return `<!DOCTYPE html>
<html lang="en" data-admin-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Admin Dashboard — Sakxu Portfolio CMS</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/admin.css?v=3" />
</head>
<body>
  <div class="admin-shell" id="admin-shell">
    <aside class="admin-sidebar" id="admin-sidebar">
      <div class="sidebar-top">
        <a href="/admin" class="sidebar-brand">
          <svg class="brand-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M3 17.5a3.5 3.5 0 0 0 7 0v-1a3.5 3.5 0 0 0-7 0Z"/></svg>
          <span>Sakxu CMS</span>
        </a>
        <button type="button" id="sidebar-collapse-btn" class="icon-btn" title="Collapse Sidebar">&laquo;</button>
      </div>
      <nav class="sidebar-nav" id="sidebar-nav">
        <button data-view="overview" class="nav-item active"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg><span class="nav-label">Overview</span></button>
        <div class="nav-group">Content</div>
        <button data-view="pages" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg><span class="nav-label">Pages</span></button>
        <button data-view="builder" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg><span class="nav-label">Page Builder</span></button>
        <button data-view="projects" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg><span class="nav-label">Projects</span></button>
        <button data-view="blog" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span class="nav-label">Blog &amp; Comments</span></button>
        <button data-view="categories" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/></svg><span class="nav-label">Categories</span></button>
        <button data-view="profile" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span class="nav-label">Profile, Skills &amp; CV</span></button>
        <button data-view="media" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><span class="nav-label">Media Library</span></button>
        <button data-view="inbox" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg><span class="nav-label">Contact Inbox</span></button>
        <div class="nav-group">Appearance</div>
        <button data-view="navigation" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span class="nav-label">Navigation</span></button>
        <button data-view="themes" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg><span class="nav-label">Themes &amp; Editor</span></button>
        <button data-view="templates" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M15 21V9"/></svg><span class="nav-label">Templates</span></button>
        <div class="nav-group">System</div>
        <button data-view="analytics" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg><span class="nav-label">Analytics</span></button>
        <button data-view="seo" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><span class="nav-label">SEO</span></button>
        <button data-view="users" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg><span class="nav-label">Users, Roles &amp; 2FA</span></button>
        <button data-view="emails" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg><span class="nav-label">Email &amp; Logs</span></button>
        <button data-view="backups" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg><span class="nav-label">Backups &amp; Restore</span></button>
        <button data-view="logs" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M9 15h6M9 11h6"/></svg><span class="nav-label">Audit Logs</span></button>
        <button data-view="settings" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span class="nav-label">Website Settings</span></button>
        <button data-view="i18n" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg><span class="nav-label">Languages</span></button>
        <button data-view="system" class="nav-item"><svg class="nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg><span class="nav-label">System Info</span></button>
      </nav>
    </aside>

    <div class="admin-main">
      <header class="admin-topbar">
        <div class="topbar-left">
          <button type="button" id="mobile-sidebar-btn" class="icon-btn mobile-only">&#9776;</button>
          <h2 id="view-title">Overview</h2>
        </div>
        <div class="topbar-right">
          <a href="/" target="_blank" class="btn btn-secondary btn-sm">View Site &nearr;</a>
          <button type="button" id="admin-theme-btn" class="btn btn-secondary btn-sm">Theme</button>
          <span class="user-chip">${escapeHtml(user.fullName || user.username)} (${escapeHtml(user.role)})</span>
          <button type="button" id="logout-btn" class="btn btn-secondary btn-sm">Logout</button>
        </div>
      </header>
      <div class="admin-content" id="admin-content">
        <div class="loading-box">Loading dashboard...</div>
      </div>
    </div>
  </div>
  <div id="toast-container" class="toast-container"></div>
  <script src="/js/admin.js?v=3" defer></script>
</body>
</html>`;
}
