export function renderSetupWizardHtml() {
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Setup Wizard — Sakxu Portfolio & CMS</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <style>
    :root { --bg:#09090b; --surface:#111114; --border:#27272a; --text:#fafafa; --muted:#a1a1aa; --accent:#38bdf8; --ok:#22c55e; --err:#ef4444; }
    * { box-sizing: border-box; }
    body { margin:0; font-family:'Inter',system-ui,sans-serif; background:var(--bg); color:var(--text); min-height:100vh; display:flex; align-items:center; justify-content:center; padding:2rem 1rem; }
    .wizard { width:100%; max-width:740px; background:var(--surface); border:1px solid var(--border); border-radius:14px; overflow:hidden; box-shadow:0 24px 64px rgba(0,0,0,.5); }
    .wizard-head { padding:1.5rem 2rem; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; }
    .wizard-head h1 { margin:0; font-size:1.15rem; font-weight:600; }
    .step-badge { font-family:'JetBrains Mono',monospace; font-size:.8rem; color:var(--accent); }
    .progress-track { height:3px; background:var(--border); }
    .progress-fill { height:100%; background:var(--accent); transition:width .25s ease; }
    .wizard-body { padding:2rem; }
    .step-pane { display:none; }
    .step-pane.active { display:block; animation:fade .2s ease; }
    @keyframes fade { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:none} }
    h2 { margin:0 0 .5rem; font-size:1.35rem; }
    p.desc { color:var(--muted); margin:0 0 1.5rem; line-height:1.5; font-size:.95rem; }
    .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
    @media(max-width:600px){ .grid-2 { grid-template-columns:1fr; } }
    label { display:block; font-size:.85rem; color:var(--muted); margin-bottom:1rem; }
    input, select, textarea { width:100%; margin-top:.35rem; padding:.65rem .8rem; background:#09090b; border:1px solid var(--border); border-radius:8px; color:var(--text); font-family:inherit; font-size:.92rem; }
    input:focus, select:focus, textarea:focus { outline:none; border-color:var(--accent); }
    .btn-row { display:flex; justify-content:space-between; align-items:center; margin-top:2rem; padding-top:1.25rem; border-top:1px solid var(--border); }
    .btn { padding:.65rem 1.25rem; border-radius:8px; border:1px solid var(--border); background:#18181b; color:var(--text); font-weight:500; cursor:pointer; font-size:.9rem; }
    .btn-primary { background:#fafafa; color:#09090b; border-color:#fafafa; }
    .btn-primary:hover { opacity:.9; }
    .btn:disabled { opacity:.5; cursor:not-allowed; }
    .status-msg { margin-top:.75rem; font-size:.88rem; padding:.6rem .85rem; border-radius:8px; display:none; }
    .status-msg.ok { display:block; background:rgba(34,197,94,.12); color:var(--ok); border:1px solid rgba(34,197,94,.3); }
    .status-msg.err { display:block; background:rgba(239,68,68,.12); color:var(--err); border:1px solid rgba(239,68,68,.3); }
    .check-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:.5rem; margin-top:.5rem; }
    .check-item { display:flex; align-items:center; gap:.5rem; padding:.45rem .65rem; border:1px solid var(--border); border-radius:6px; font-size:.85rem; cursor:pointer; }
    .check-item input { width:auto; margin:0; }
  </style>
</head>
<body>
  <div class="wizard">
    <div class="wizard-head">
      <h1>Sakxu Portfolio &amp; CMS</h1>
      <span class="step-badge" id="step-indicator">Step 1 of 7</span>
    </div>
    <div class="progress-track"><div class="progress-fill" id="progress-fill" style="width:14%"></div></div>

    <div class="wizard-body">
      <!-- Step 1: Welcome -->
      <div class="step-pane active" data-step="1">
        <h2>Welcome to Your Portfolio CMS</h2>
        <p class="desc">This guided installer will connect your MongoDB database, create your Owner account, configure branding, choose a starting layout template, and optionally verify SMTP email delivery.</p>
        <div id="secret-box" style="display:none">
          <label>Deployment Setup Secret
            <input type="password" id="setup-secret" placeholder="Enter your SETUP_SECRET from environment variables" />
          </label>
        </div>
        <div id="serverless-note" class="status-msg" style="display:none"></div>
      </div>

      <!-- Step 2: Database -->
      <div class="step-pane" data-step="2">
        <h2>Database Configuration</h2>
        <p class="desc">Connect to MongoDB or MongoDB Atlas. On serverless hosts (Vercel, Netlify, Cloudflare), set <code>MONGODB_URI</code> in your environment variables.</p>
        <label>MongoDB Connection URI
          <input type="text" id="db-uri" placeholder="mongodb+srv://user:pass@cluster.mongodb.net" />
        </label>
        <label>Database Name
          <input type="text" id="db-name" value="sakxu_portfolio" />
        </label>
        <button type="button" class="btn" id="btn-test-db">Test Connection</button>
        <div id="db-status" class="status-msg"></div>
      </div>

      <!-- Step 3: Admin Account -->
      <div class="step-pane" data-step="3">
        <h2>Administrator Account</h2>
        <p class="desc">Create the primary Owner account with full permissions.</p>
        <div class="grid-2">
          <label>Full Name <input type="text" id="admin-name" placeholder="Alex Mercer" required /></label>
          <label>Username <input type="text" id="admin-username" placeholder="alex" required /></label>
        </div>
        <div class="grid-2">
          <label>Email Address <input type="email" id="admin-email" placeholder="alex@example.com" required /></label>
          <label>Password (min 8 chars) <input type="password" id="admin-password" required /></label>
        </div>
        <label>Profile Picture URL (optional)
          <input type="url" id="admin-avatar" placeholder="https://images.unsplash.com/..." />
        </label>
      </div>

      <!-- Step 4: Website Config -->
      <div class="step-pane" data-step="4">
        <h2>Website Configuration</h2>
        <p class="desc">Set your portfolio identity, URL, and regional preferences.</p>
        <div class="grid-2">
          <label>Website Name <input type="text" id="site-name" value="Sakxu Portfolio" /></label>
          <label>Website URL <input type="url" id="site-url" /></label>
        </div>
        <label>Website Description
          <textarea id="site-desc" rows="3">Software engineer &amp; product designer crafting resilient digital products.</textarea>
        </label>
        <div class="grid-2">
          <label>Logo URL (optional) <input type="url" id="site-logo" /></label>
          <label>Favicon URL (optional) <input type="url" id="site-favicon" /></label>
        </div>
        <div class="grid-2">
          <label>Default Language
            <select id="site-lang"><option value="en">English (en)</option></select>
          </label>
          <label>Time Zone
            <select id="site-tz">
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Europe/Berlin">Europe/Berlin</option>
              <option value="Asia/Tokyo">Asia/Tokyo</option>
            </select>
          </label>
        </div>
      </div>

      <!-- Step 5: Template Selection -->
      <div class="step-pane" data-step="5">
        <h2>Template &amp; Theme Selection</h2>
        <p class="desc">Pick a starting layout and color scheme. You can switch or customize everything later without losing content.</p>
        <div class="grid-2">
          <label>Portfolio Layout Template
            <select id="tpl-select">
              <option value="minimal-developer">Minimal Developer</option>
              <option value="creative-designer">Creative Designer</option>
              <option value="professional-freelancer">Professional Freelancer</option>
              <option value="photography-portfolio">Photography Portfolio</option>
              <option value="personal-blog-portfolio">Personal Blog &amp; Portfolio</option>
            </select>
          </label>
          <label>Color Scheme
            <select id="theme-select">
              <option value="pure-white">Pure White</option>
              <option value="midnight-black">Midnight Black</option>
              <option value="minimal-professional">Minimal Professional</option>
              <option value="developer-portfolio">Developer Portfolio</option>
              <option value="creative-portfolio">Creative Portfolio</option>
            </select>
          </label>
        </div>
        <label>Enabled Pages</label>
        <div class="check-grid" id="pages-checklist">
          <label class="check-item"><input type="checkbox" value="about" checked /> About</label>
          <label class="check-item"><input type="checkbox" value="projects" checked /> Projects</label>
          <label class="check-item"><input type="checkbox" value="blog" checked /> Blog</label>
          <label class="check-item"><input type="checkbox" value="contact" checked /> Contact</label>
          <label class="check-item"><input type="checkbox" value="resume" checked /> Resume</label>
          <label class="check-item"><input type="checkbox" value="services" /> Services</label>
          <label class="check-item"><input type="checkbox" value="gallery" /> Gallery</label>
          <label class="check-item"><input type="checkbox" value="faq" /> FAQ</label>
        </div>
      </div>

      <!-- Step 6: Email Config -->
      <div class="step-pane" data-step="6">
        <h2>Email Configuration (Optional)</h2>
        <p class="desc">Configure SMTP for contact notifications and password resets. You can skip this and configure it later.</p>
        <div class="grid-2">
          <label>SMTP Host <input type="text" id="smtp-host" placeholder="smtp.resend.com" /></label>
          <label>SMTP Port <input type="number" id="smtp-port" value="587" /></label>
        </div>
        <div class="grid-2">
          <label>SMTP Username <input type="text" id="smtp-user" /></label>
          <label>SMTP Password <input type="password" id="smtp-pass" /></label>
        </div>
        <label>From Address <input type="text" id="smtp-from" placeholder="Portfolio <noreply@example.com>" /></label>
        <button type="button" class="btn" id="btn-test-smtp">Send Test Email</button>
        <div id="smtp-status" class="status-msg"></div>
      </div>

      <!-- Step 7: Complete -->
      <div class="step-pane" data-step="7">
        <h2>Ready to Initialize</h2>
        <p class="desc">Click <strong>Complete Installation</strong> to initialize collections, indexes, default content, and lock this setup wizard permanently.</p>
        <div id="final-status" class="status-msg"></div>
      </div>

      <div class="btn-row">
        <button type="button" class="btn" id="btn-prev" disabled>Back</button>
        <button type="button" class="btn btn-primary" id="btn-next">Continue</button>
      </div>
    </div>
  </div>

  <script>
    (function(){
      let step = 1;
      const total = 7;
      let statusInfo = {};

      document.getElementById('site-url').value = window.location.origin;

      function getCookie(name){
        const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
        return m ? decodeURIComponent(m[1]) : '';
      }

      fetch('/api/setup/status').then(r=>r.json()).then(data=>{
        statusInfo = data;
        if(data.requiresSetupSecret) document.getElementById('secret-box').style.display = 'block';
        if(data.defaultDbName) document.getElementById('db-name').value = data.defaultDbName;
        if(data.isServerless){
          const n = document.getElementById('serverless-note');
          n.className = 'status-msg ok';
          n.textContent = data.hasEnvMongoUri
            ? 'Serverless environment detected. MONGODB_URI is configured via environment variables.'
            : 'Serverless environment detected. Please set MONGODB_URI in your host environment variables.';
          if(data.hasEnvMongoUri) document.getElementById('db-uri').placeholder = 'Using MONGODB_URI from environment';
        }
      });

      function renderStep(){
        document.querySelectorAll('.step-pane').forEach(el => {
          el.classList.toggle('active', Number(el.dataset.step) === step);
        });
        document.getElementById('step-indicator').textContent = 'Step ' + step + ' of ' + total;
        document.getElementById('progress-fill').style.width = Math.round((step / total) * 100) + '%';
        document.getElementById('btn-prev').disabled = step === 1;
        document.getElementById('btn-next').textContent = step === total ? 'Complete Installation' : 'Continue';
      }

      async function apiPost(url, body){
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCookie('sakxu_csrf') },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'Request failed');
        return data;
      }

      document.getElementById('btn-test-db').addEventListener('click', async () => {
        const el = document.getElementById('db-status');
        el.className = 'status-msg'; el.style.display = 'none';
        try {
          const r = await apiPost('/api/setup/test-db', {
            setupSecret: document.getElementById('setup-secret').value,
            mongodbUri: document.getElementById('db-uri').value,
            mongodbDbName: document.getElementById('db-name').value,
          });
          el.className = 'status-msg ok';
          el.textContent = 'Connected successfully to database: ' + r.dbName;
        } catch(e) {
          el.className = 'status-msg err';
          el.textContent = e.message;
        }
      });

      document.getElementById('btn-test-smtp').addEventListener('click', async () => {
        const el = document.getElementById('smtp-status');
        el.className = 'status-msg'; el.style.display = 'none';
        try {
          await apiPost('/api/setup/test-smtp', {
            setupSecret: document.getElementById('setup-secret').value,
            host: document.getElementById('smtp-host').value,
            port: document.getElementById('smtp-port').value,
            user: document.getElementById('smtp-user').value,
            pass: document.getElementById('smtp-pass').value,
            from: document.getElementById('smtp-from').value,
            testTo: document.getElementById('admin-email').value,
          });
          el.className = 'status-msg ok';
          el.textContent = 'Test email sent successfully!';
        } catch(e) {
          el.className = 'status-msg err';
          el.textContent = e.message;
        }
      });

      document.getElementById('btn-prev').addEventListener('click', () => {
        if(step > 1){ step--; renderStep(); }
      });

      document.getElementById('btn-next').addEventListener('click', async () => {
        if(step < total){
          if(step === 1 && statusInfo.requiresSetupSecret){
            try {
              await apiPost('/api/setup/verify-secret', { setupSecret: document.getElementById('setup-secret').value });
            } catch(e){ alert(e.message); return; }
          }
          if(step === 3){
            if(!document.getElementById('admin-name').value || !document.getElementById('admin-email').value || !document.getElementById('admin-username').value || document.getElementById('admin-password').value.length < 8){
              alert('Please fill all admin fields (password min 8 characters).');
              return;
            }
          }
          step++;
          renderStep();
          return;
        }

        const btn = document.getElementById('btn-next');
        const msg = document.getElementById('final-status');
        btn.disabled = true; btn.textContent = 'Installing...';
        msg.className = 'status-msg'; msg.style.display = 'none';

        const enabledPages = Array.from(document.querySelectorAll('#pages-checklist input:checked')).map(i => i.value);
        try {
          const r = await apiPost('/api/setup/complete', {
            setupSecret: document.getElementById('setup-secret').value,
            mongodbUri: document.getElementById('db-uri').value,
            mongodbDbName: document.getElementById('db-name').value,
            admin: {
              fullName: document.getElementById('admin-name').value,
              username: document.getElementById('admin-username').value,
              email: document.getElementById('admin-email').value,
              password: document.getElementById('admin-password').value,
              avatarUrl: document.getElementById('admin-avatar').value,
            },
            website: {
              siteName: document.getElementById('site-name').value,
              siteUrl: document.getElementById('site-url').value,
              siteDescription: document.getElementById('site-desc').value,
              logoUrl: document.getElementById('site-logo').value,
              faviconUrl: document.getElementById('site-favicon').value,
              defaultLanguage: document.getElementById('site-lang').value,
              timezone: document.getElementById('site-tz').value,
            },
            template: {
              selectedTemplate: document.getElementById('tpl-select').value,
              selectedTheme: document.getElementById('theme-select').value,
              enabledPages,
            },
            smtp: {
              host: document.getElementById('smtp-host').value,
              port: document.getElementById('smtp-port').value,
              user: document.getElementById('smtp-user').value,
              pass: document.getElementById('smtp-pass').value,
              from: document.getElementById('smtp-from').value,
            },
          });
          msg.className = 'status-msg ok';
          msg.textContent = 'Installation complete! Redirecting to dashboard...';
          setTimeout(() => { window.location.href = r.redirectTo || '/admin'; }, 800);
        } catch(e) {
          btn.disabled = false; btn.textContent = 'Complete Installation';
          msg.className = 'status-msg err';
          msg.textContent = e.message;
        }
      });
    })();
  </script>
</body>
</html>`;
}
