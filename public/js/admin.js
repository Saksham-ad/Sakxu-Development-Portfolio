(function () {
  const contentEl = document.getElementById('admin-content');
  const titleEl = document.getElementById('view-title');
  const shellEl = document.getElementById('admin-shell');
  const sidebarEl = document.getElementById('admin-sidebar');

  // Independent Admin Light/Dark theme
  const savedAdminTheme = localStorage.getItem('sakxu_admin_theme') || 'dark';
  document.documentElement.setAttribute('data-admin-theme', savedAdminTheme);

  document.getElementById('admin-theme-btn').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-admin-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-admin-theme', next);
    localStorage.setItem('sakxu_admin_theme', next);
  });

  document.getElementById('sidebar-collapse-btn').addEventListener('click', () => {
    shellEl.classList.toggle('is-collapsed');
  });

  document.getElementById('mobile-sidebar-btn').addEventListener('click', () => {
    sidebarEl.classList.toggle('open');
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await api('POST', '/api/auth/logout');
    window.location.href = '/admin/login';
  });

  function getCookie(n) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function toast(msg, type = 'ok') {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    document.getElementById('toast-container').appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const progressEl = document.createElement('div');
  progressEl.className = 'admin-progress';
  progressEl.innerHTML = '<div class="admin-progress-bar"></div>';
  document.body.appendChild(progressEl);
  let activeRequests = 0;

  async function api(method, url, body) {
    activeRequests++;
    progressEl.classList.add('is-active');
    const opts = {
      method,
      headers: { 'x-csrf-token': getCookie('sakxu_csrf') },
    };
    if (body instanceof FormData) {
      opts.body = body;
    } else if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    try {
      const res = await fetch(url, opts);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } finally {
      activeRequests = Math.max(0, activeRequests - 1);
      if (activeRequests === 0) progressEl.classList.remove('is-active');
    }
  }

  // Navigation switching
  const navButtons = document.querySelectorAll('#sidebar-nav .nav-item');
  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      navButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sidebarEl.classList.remove('open');
      loadView(btn.dataset.view);
    });
  });

  async function loadView(view) {
    titleEl.textContent = view.charAt(0).toUpperCase() + view.slice(1);
    contentEl.innerHTML = `
      <div class="stats-row">
        <div class="stat-box"><div class="skeleton" style="height:14px;width:55%;margin-bottom:10px"></div><div class="skeleton" style="height:28px;width:40%"></div></div>
        <div class="stat-box"><div class="skeleton" style="height:14px;width:60%;margin-bottom:10px"></div><div class="skeleton" style="height:28px;width:35%"></div></div>
        <div class="stat-box"><div class="skeleton" style="height:14px;width:50%;margin-bottom:10px"></div><div class="skeleton" style="height:28px;width:45%"></div></div>
      </div>
      <div class="panel">
        <div class="skeleton" style="height:18px;width:28%;margin-bottom:16px"></div>
        <div class="skeleton" style="height:14px;width:100%;margin-bottom:10px"></div>
        <div class="skeleton" style="height:14px;width:88%;margin-bottom:10px"></div>
        <div class="skeleton" style="height:14px;width:72%"></div>
      </div>
    `;
    try {
      switch (view) {
        case 'overview': return await renderOverview();
        case 'pages': return await renderPages();
        case 'builder': return await renderPageBuilder();
        case 'projects': return await renderProjects();
        case 'blog': return await renderBlog();
        case 'categories': return await renderCategories();
        case 'profile': return await renderProfile();
        case 'media': return await renderMedia();
        case 'inbox': return await renderInbox();
        case 'navigation': return await renderNavigation();
        case 'themes': return await renderThemes();
        case 'templates': return await renderTemplates();
        case 'analytics': return await renderAnalytics();
        case 'seo': return await renderSeo();
        case 'users': return await renderUsers();
        case 'emails': return await renderEmails();
        case 'backups': return await renderBackups();
        case 'logs': return await renderLogs();
        case 'settings': return await renderSettings();
        case 'i18n': return await renderI18n();
        case 'system': return await renderSystem();
      }
    } catch (err) {
      contentEl.innerHTML = `<div class="panel" style="color:var(--a-err)">Error: ${esc(err.message)}</div>`;
    }
  }

  // 1. Overview
  async function renderOverview() {
    const data = await api('GET', '/api/admin/overview');
    const a = data.analytics;
    contentEl.innerHTML = `
      <div class="stats-row">
        <div class="stat-box"><div class="muted">30d Page Views</div><div class="val">${a.totalViews}</div></div>
        <div class="stat-box"><div class="muted">Unique Visitors</div><div class="val">${a.uniqueVisitors}</div></div>
        <div class="stat-box"><div class="muted">Unread Messages</div><div class="val">${data.counts.unreadMessages}</div></div>
        <div class="stat-box"><div class="muted">Total Pages / Media</div><div class="val">${data.counts.totalPages} / ${data.counts.totalMedia}</div></div>
      </div>
      <div class="grid-2">
        <div class="panel">
          <h3>Popular Projects</h3>
          <table class="admin-table"><thead><tr><th>Project</th><th>Views</th></tr></thead><tbody>
            ${(a.popularProjects || []).map((p) => `<tr><td>${esc(p.title)}</td><td>${p.views || 0}</td></tr>`).join('')}
          </tbody></table>
        </div>
        <div class="panel">
          <h3>System Status</h3>
          <p>Node.js: <strong>${esc(data.system.nodeVersion)}</strong></p>
          <p>Uptime: <strong>${data.system.uptimeSeconds}s</strong></p>
          <p>Storage: <strong>${esc(data.system.storageProvider)}</strong></p>
          <p>Cache: <strong>${data.system.redisConfigured ? 'Redis' : 'In-Memory LRU'}</strong></p>
        </div>
      </div>
      <div class="panel">
        <h3>Recently Updated Posts</h3>
        <table class="admin-table"><thead><tr><th>Title</th><th>Status</th><th>Updated</th></tr></thead><tbody>
          ${(data.recentPosts || []).map((p) => `<tr><td>${esc(p.title)}</td><td><span class="badge">${esc(p.status)}</span></td><td>${new Date(p.updatedAt).toLocaleDateString()}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
  }

  // 2. Pages
  async function renderPages() {
    const { pages } = await api('GET', '/api/admin/pages');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Create Custom Page</h3>
        <form id="new-page-form" class="admin-form" style="grid-template-columns:1fr 1fr auto;align-items:end">
          <label>Title <input type="text" name="title" required placeholder="Services" /></label>
          <label>Slug <input type="text" name="slug" placeholder="services" /></label>
          <button type="submit" class="btn btn-primary">Create Page</button>
        </form>
      </div>
      <div class="panel">
        <h3>All Pages</h3>
        <table class="admin-table">
          <thead><tr><th>Title</th><th>Slug</th><th>Status</th><th>Enabled</th><th>Actions</th></tr></thead>
          <tbody>
            ${pages
              .map(
                (p) => `
              <tr>
                <td>${esc(p.title)} ${p.isBuiltin ? '<span class="badge">Built-in</span>' : ''}</td>
                <td>/${esc(p.slug === 'home' ? '' : p.slug)}</td>
                <td>${esc(p.status)}</td>
                <td><input type="checkbox" class="js-toggle-page" data-id="${p._id}" ${p.enabled ? 'checked' : ''} /></td>
                <td style="display:flex;gap:.4rem">
                  <button class="btn btn-sm js-edit-builder" data-slug="${esc(p.slug)}">Page Builder</button>
                  <button class="btn btn-sm js-dup-page" data-id="${p._id}">Duplicate</button>
                  ${!p.isBuiltin ? `<button class="btn btn-sm btn-danger js-del-page" data-id="${p._id}">Delete</button>` : ''}
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('new-page-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      await api('POST', '/api/admin/pages', { ...fd, status: 'published', enabled: true });
      toast('Page created');
      renderPages();
    });

    contentEl.querySelectorAll('.js-toggle-page').forEach((cb) => {
      cb.addEventListener('change', async () => {
        await api('PUT', `/api/admin/pages/${cb.dataset.id}`, { enabled: cb.checked });
        toast('Page visibility updated');
      });
    });

    contentEl.querySelectorAll('.js-dup-page').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api('POST', `/api/admin/pages/${btn.dataset.id}/duplicate`);
        toast('Page duplicated');
        renderPages();
      });
    });

    contentEl.querySelectorAll('.js-del-page').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this page?')) return;
        await api('DELETE', `/api/admin/pages/${btn.dataset.id}`);
        toast('Page deleted');
        renderPages();
      });
    });

    contentEl.querySelectorAll('.js-edit-builder').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.__builderTargetSlug = btn.dataset.slug;
        document.querySelector('[data-view="builder"]').click();
      });
    });
  }

  // 3. Visual Drag-and-Drop Page Builder
  async function renderPageBuilder() {
    const { pages } = await api('GET', '/api/admin/pages');
    let selectedPage = pages.find((p) => p.slug === (window.__builderTargetSlug || 'home')) || pages[0];
    let sections = JSON.parse(JSON.stringify(selectedPage.sections || []));

    const SECTION_TYPES = ['hero', 'text', 'image', 'video', 'buttons', 'gallery', 'projects', 'skills', 'statistics', 'timeline', 'testimonials', 'faq', 'contact_form', 'social_links', 'code_block', 'divider', 'columns', 'embed', 'custom_html'];

    function draw() {
      contentEl.innerHTML = `
        <div class="panel" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem">
          <div style="display:flex;gap:.75rem;align-items:center">
            <label style="margin:0">Editing Page:
              <select id="pb-page-select">${pages.map((p) => `<option value="${p._id}" ${p._id === selectedPage._id ? 'selected' : ''}>${esc(p.title)} (/${esc(p.slug)})</option>`).join('')}</select>
            </label>
            <select id="pb-status-select">
              <option value="published" ${selectedPage.status === 'published' ? 'selected' : ''}>Published</option>
              <option value="draft" ${selectedPage.status === 'draft' ? 'selected' : ''}>Draft</option>
              <option value="scheduled" ${selectedPage.status === 'scheduled' ? 'selected' : ''}>Scheduled</option>
            </select>
          </div>
          <div style="display:flex;gap:.5rem">
            <a href="/${selectedPage.slug === 'home' ? '' : esc(selectedPage.slug)}" target="_blank" class="btn btn-sm">Preview &nearr;</a>
            <button id="pb-revisions-btn" class="btn btn-sm">Revisions</button>
            <button id="pb-save-btn" class="btn btn-primary btn-sm">Save &amp; Publish</button>
          </div>
        </div>

        <div class="builder-layout">
          <div class="panel">
            <h3 style="margin-top:0">Add Section</h3>
            <div class="palette-grid">
              ${SECTION_TYPES.map((t) => `<button type="button" class="btn btn-sm js-add-sec" data-type="${t}">${esc(t)}</button>`).join('')}
            </div>
          </div>

          <div id="pb-canvas">
            ${sections.length === 0 ? '<div class="panel muted">No sections yet. Click a section type on the left to add one, then drag to reorder.</div>' : ''}
            ${sections
              .map(
                (sec, idx) => `
              <div class="section-card" draggable="true" data-idx="${idx}">
                <div class="section-card-head">
                  <strong>#${idx + 1} &middot; ${esc(sec.type.toUpperCase())}</strong>
                  <div style="display:flex;gap:.35rem">
                    <button type="button" class="btn btn-sm js-dup-sec" data-idx="${idx}">Duplicate</button>
                    <button type="button" class="btn btn-sm btn-danger js-del-sec" data-idx="${idx}">Remove</button>
                  </div>
                </div>
                <div class="admin-form">
                  <div class="grid-2">
                    <label>Heading <input type="text" class="js-sec-field" data-idx="${idx}" data-path="data.heading" value="${esc(sec.data?.heading || '')}" /></label>
                    <label>Alignment
                      <select class="js-sec-field" data-idx="${idx}" data-path="style.alignment">
                        <option value="left" ${sec.style?.alignment === 'left' ? 'selected' : ''}>Left</option>
                        <option value="center" ${sec.style?.alignment === 'center' ? 'selected' : ''}>Center</option>
                        <option value="right" ${sec.style?.alignment === 'right' ? 'selected' : ''}>Right</option>
                      </select>
                    </label>
                  </div>
                  <div class="grid-2">
                    <label>Background Color <input type="text" class="js-sec-field" data-idx="${idx}" data-path="style.backgroundColor" value="${esc(sec.style?.backgroundColor || '')}" placeholder="transparent or #111114" /></label>
                    <label>Animation
                      <select class="js-sec-field" data-idx="${idx}" data-path="style.animation">
                        <option value="fade-up" ${sec.style?.animation === 'fade-up' ? 'selected' : ''}>Fade Up</option>
                        <option value="none" ${sec.style?.animation === 'none' ? 'selected' : ''}>None</option>
                      </select>
                    </label>
                  </div>
                  <label>Section JSON Data (Content, URLs, Items)
                    <textarea rows="3" class="js-sec-json" data-idx="${idx}" style="font-family:monospace;font-size:.8rem">${esc(JSON.stringify(sec.data || {}, null, 2))}</textarea>
                  </label>
                </div>
              </div>`
              )
              .join('')}
          </div>
        </div>
      `;

      document.getElementById('pb-page-select').addEventListener('change', (e) => {
        selectedPage = pages.find((p) => p._id === e.target.value);
        window.__builderTargetSlug = selectedPage.slug;
        sections = JSON.parse(JSON.stringify(selectedPage.sections || []));
        draw();
      });

      contentEl.querySelectorAll('.js-add-sec').forEach((btn) => {
        btn.addEventListener('click', () => {
          sections.push({
            id: `sec-${Date.now()}`,
            type: btn.dataset.type,
            data: { heading: `New ${btn.dataset.type} section` },
            style: { alignment: 'left', spacing: 'md', animation: 'fade-up', visibleDesktop: true, visibleMobile: true },
          });
          draw();
        });
      });

      contentEl.querySelectorAll('.js-dup-sec').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.idx);
          const clone = JSON.parse(JSON.stringify(sections[i]));
          clone.id = `sec-${Date.now()}`;
          sections.splice(i + 1, 0, clone);
          draw();
        });
      });

      contentEl.querySelectorAll('.js-del-sec').forEach((btn) => {
        btn.addEventListener('click', () => {
          sections.splice(Number(btn.dataset.idx), 1);
          draw();
        });
      });

      contentEl.querySelectorAll('.js-sec-field').forEach((inp) => {
        inp.addEventListener('change', () => {
          const i = Number(inp.dataset.idx);
          const [group, key] = inp.dataset.path.split('.');
          sections[i][group] = sections[i][group] || {};
          sections[i][group][key] = inp.value;
        });
      });

      contentEl.querySelectorAll('.js-sec-json').forEach((ta) => {
        ta.addEventListener('change', () => {
          try {
            sections[Number(ta.dataset.idx)].data = JSON.parse(ta.value);
          } catch {
            toast('Invalid JSON in section data', 'err');
          }
        });
      });

      // Drag and drop reordering
      let dragIdx = null;
      contentEl.querySelectorAll('.section-card').forEach((card) => {
        card.addEventListener('dragstart', () => {
          dragIdx = Number(card.dataset.idx);
          card.classList.add('dragging');
        });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));
        card.addEventListener('dragover', (e) => e.preventDefault());
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          const targetIdx = Number(card.dataset.idx);
          if (dragIdx === null || dragIdx === targetIdx) return;
          const [moved] = sections.splice(dragIdx, 1);
          sections.splice(targetIdx, 0, moved);
          draw();
        });
      });

      document.getElementById('pb-save-btn').addEventListener('click', async () => {
        await api('PUT', `/api/admin/pages/${selectedPage._id}`, {
          status: document.getElementById('pb-status-select').value,
          sections,
        });
        toast('Page saved & revision recorded');
      });

      document.getElementById('pb-revisions-btn').addEventListener('click', async () => {
        const { revisions } = await api('GET', `/api/admin/pages/${selectedPage._id}/revisions`);
        alert(`Saved revisions: ${revisions.length}\n` + revisions.slice(0, 5).map((r) => `- ${r.createdAt} by ${r.savedBy}`).join('\n'));
      });
    }
    draw();
  }

  // 4. Projects
  async function renderProjects() {
    const { projects } = await api('GET', '/api/admin/projects');
    let editingId = null;

    contentEl.innerHTML = `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
          <h3 id="proj-form-title" style="margin:0">Add Project</h3>
          <button type="button" id="proj-cancel-btn" class="btn btn-sm" style="display:none">Cancel Edit</button>
        </div>
        <form id="proj-form" class="admin-form">
          <div class="grid-2">
            <label>Title <input name="title" required /></label>
            <label>Category <input name="category" value="web-apps" /></label>
          </div>
          <label>Summary <input name="summary" /></label>
          <label>Description <textarea name="description" rows="3"></textarea></label>
          <div class="grid-3">
            <label>Tags (comma-separated) <input name="tags" placeholder="Node.js, MongoDB" /></label>
            <label>GitHub URL <input name="githubUrl" /></label>
            <label>Live URL <input name="liveUrl" /></label>
          </div>
          <div class="grid-2">
            <label>Cover Image URL <input name="coverImage" /></label>
            <label style="display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="featured" style="width:auto" /> Featured on Home</label>
          </div>
          <button type="submit" id="proj-submit-btn" class="btn btn-primary" style="width:max-content">Save Project</button>
        </form>
      </div>
      <div class="panel">
        <h3>Projects (${projects.length})</h3>
        <table class="admin-table"><thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Views</th><th>Actions</th></tr></thead><tbody>
          ${projects.map((p) => `<tr><td>${esc(p.title)}</td><td>${esc(p.category)}</td><td>${esc(p.status)}</td><td>${p.views || 0}</td><td style="display:flex;gap:.4rem"><button class="btn btn-sm js-edit-proj" data-id="${p._id}">Edit</button><button class="btn btn-sm btn-danger js-del-proj" data-id="${p._id}">Delete</button></td></tr>`).join('')}
        </tbody></table>
      </div>
    `;

    const form = document.getElementById('proj-form');
    const titleElForm = document.getElementById('proj-form-title');
    const submitBtn = document.getElementById('proj-submit-btn');
    const cancelBtn = document.getElementById('proj-cancel-btn');

    const resetProjForm = () => {
      editingId = null;
      form.reset();
      titleElForm.textContent = 'Add Project';
      submitBtn.textContent = 'Save Project';
      cancelBtn.style.display = 'none';
    };

    cancelBtn.addEventListener('click', resetProjForm);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const body = Object.fromEntries(fd.entries());
      body.featured = fd.get('featured') === 'on';
      if (editingId) {
        await api('PUT', `/api/admin/projects/${editingId}`, body);
        toast('Project updated');
      } else {
        await api('POST', '/api/admin/projects', body);
        toast('Project created');
      }
      renderProjects();
    });

    contentEl.querySelectorAll('.js-edit-proj').forEach((b) => b.addEventListener('click', () => {
      const p = projects.find((item) => item._id === b.dataset.id);
      if (!p) return;
      editingId = p._id;
      form.elements.title.value = p.title || '';
      form.elements.category.value = p.category || '';
      form.elements.summary.value = p.summary || '';
      form.elements.description.value = p.description || '';
      form.elements.tags.value = Array.isArray(p.tags) ? p.tags.join(', ') : (p.tags || '');
      form.elements.githubUrl.value = p.githubUrl || '';
      form.elements.liveUrl.value = p.liveUrl || '';
      form.elements.coverImage.value = p.coverImage || '';
      form.elements.featured.checked = Boolean(p.featured);
      titleElForm.textContent = `Edit Project: ${p.title}`;
      submitBtn.textContent = 'Update Project';
      cancelBtn.style.display = 'inline-flex';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));

    contentEl.querySelectorAll('.js-del-proj').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this project?')) return;
      await api('DELETE', `/api/admin/projects/${b.dataset.id}`);
      toast('Project deleted');
      renderProjects();
    }));
  }

  // 5. Blog & Comments
  async function renderBlog() {
    const { posts, comments } = await api('GET', '/api/admin/blog');
    let editingPostId = null;

    contentEl.innerHTML = `
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
          <h3 id="post-form-title" style="margin:0">Write Blog Post (Markdown Supported)</h3>
          <button type="button" id="post-cancel-btn" class="btn btn-sm" style="display:none">Cancel Edit</button>
        </div>
        <form id="post-form" class="admin-form">
          <div class="grid-3">
            <label>Title <input name="title" required /></label>
            <label>Slug <input name="slug" placeholder="auto-generated-from-title" /></label>
            <label>Category <input name="category" value="engineering" /></label>
          </div>
          <label>Excerpt <input name="excerpt" /></label>
          <label>Content (Markdown) <textarea name="content" rows="8" placeholder="## Heading\nWrite your article..."></textarea></label>
          <div class="grid-3">
            <label>Tags <input name="tags" placeholder="Node.js, CSS" /></label>
            <label>Cover Image URL <input name="coverImage" /></label>
            <label>Status <select name="status"><option value="published">Published</option><option value="draft">Draft</option><option value="scheduled">Scheduled</option></select></label>
          </div>
          <label style="display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="allowComments" checked style="width:auto" /> Allow Comments</label>
          <button type="submit" id="post-submit-btn" class="btn btn-primary" style="width:max-content">Publish / Save Post</button>
        </form>
      </div>
      <div class="panel">
        <h3>Posts (${posts.length})</h3>
        <table class="admin-table"><thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Views</th><th>Actions</th></tr></thead><tbody>
          ${posts.map((p) => `<tr><td>${esc(p.title)}</td><td>${esc(p.category || '')}</td><td><span class="badge">${esc(p.status)}</span></td><td>${p.views || 0}</td><td style="display:flex;gap:.4rem"><button class="btn btn-sm js-edit-post" data-id="${p._id}">Edit</button><a href="/blog/${esc(p.slug)}" target="_blank" class="btn btn-sm">View</a><button class="btn btn-sm btn-danger js-del-post" data-id="${p._id}">Delete</button></td></tr>`).join('')}
        </tbody></table>
      </div>
      <div class="panel">
        <h3>Comment Moderation (${comments.length})</h3>
        <table class="admin-table"><thead><tr><th>Author</th><th>Comment</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          ${comments.map((c) => `<tr><td>${c.authorName}</td><td>${c.content}</td><td>${esc(c.status)}</td><td style="display:flex;gap:.35rem"><button class="btn btn-sm js-mod-cmt" data-id="${c._id}" data-status="approved">Approve</button><button class="btn btn-sm btn-danger js-del-cmt" data-id="${c._id}">Delete</button></td></tr>`).join('')}
        </tbody></table>
      </div>
    `;

    const postForm = document.getElementById('post-form');
    const postTitleEl = document.getElementById('post-form-title');
    const postSubmitBtn = document.getElementById('post-submit-btn');
    const postCancelBtn = document.getElementById('post-cancel-btn');

    const resetPostForm = () => {
      editingPostId = null;
      postForm.reset();
      postForm.elements.allowComments.checked = true;
      postTitleEl.textContent = 'Write Blog Post (Markdown Supported)';
      postSubmitBtn.textContent = 'Publish / Save Post';
      postCancelBtn.style.display = 'none';
    };

    postCancelBtn.addEventListener('click', resetPostForm);

    postForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(postForm);
      const body = Object.fromEntries(fd.entries());
      body.allowComments = fd.get('allowComments') === 'on';
      if (editingPostId) {
        await api('PUT', `/api/admin/blog/${editingPostId}`, body);
        toast('Post updated');
      } else {
        await api('POST', '/api/admin/blog', body);
        toast('Post saved');
      }
      renderBlog();
    });

    contentEl.querySelectorAll('.js-edit-post').forEach((b) => b.addEventListener('click', () => {
      const p = posts.find((item) => item._id === b.dataset.id);
      if (!p) return;
      editingPostId = p._id;
      postForm.elements.title.value = p.title || '';
      postForm.elements.slug.value = p.slug || '';
      postForm.elements.category.value = p.category || 'engineering';
      postForm.elements.excerpt.value = p.excerpt || '';
      postForm.elements.content.value = p.content || '';
      postForm.elements.tags.value = Array.isArray(p.tags) ? p.tags.join(', ') : (p.tags || '');
      postForm.elements.coverImage.value = p.coverImage || '';
      postForm.elements.status.value = p.status || 'published';
      postForm.elements.allowComments.checked = p.allowComments !== false;
      postTitleEl.textContent = `Edit Post: ${p.title}`;
      postSubmitBtn.textContent = 'Update Post';
      postCancelBtn.style.display = 'inline-flex';
      postForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));

    contentEl.querySelectorAll('.js-del-post').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this blog post?')) return;
      await api('DELETE', `/api/admin/blog/${b.dataset.id}`);
      toast('Post deleted');
      renderBlog();
    }));
    contentEl.querySelectorAll('.js-mod-cmt').forEach((b) => b.addEventListener('click', async () => {
      await api('PUT', `/api/admin/comments/${b.dataset.id}`, { status: b.dataset.status });
      toast('Comment approved');
      renderBlog();
    }));
    contentEl.querySelectorAll('.js-del-cmt').forEach((b) => b.addEventListener('click', async () => {
      await api('DELETE', `/api/admin/comments/${b.dataset.id}`);
      toast('Comment deleted');
      renderBlog();
    }));
  }

  // 6. Categories
  async function renderCategories() {
    const { categories } = await api('GET', '/api/admin/categories');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Add Category</h3>
        <form id="cat-form" class="admin-form" style="grid-template-columns:1fr 150px auto;align-items:end">
          <label>Name <input name="name" required /></label>
          <label>Type <select name="type"><option value="project">Project</option><option value="blog">Blog</option></select></label>
          <button class="btn btn-primary" type="submit">Add</button>
        </form>
      </div>
      <div class="panel">
        <table class="admin-table"><thead><tr><th>Name</th><th>Slug</th><th>Type</th><th>Action</th></tr></thead><tbody>
          ${categories.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.slug)}</td><td>${esc(c.type)}</td><td><button class="btn btn-sm btn-danger js-del-cat" data-id="${c._id}">Delete</button></td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
    document.getElementById('cat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('POST', '/api/admin/categories', Object.fromEntries(new FormData(e.target).entries()));
      toast('Category added');
      renderCategories();
    });
    contentEl.querySelectorAll('.js-del-cat').forEach((b) => b.addEventListener('click', async () => {
      await api('DELETE', `/api/admin/categories/${b.dataset.id}`);
      renderCategories();
    }));
  }

  // 7. Profile, Skills, Experience, Education, Certificates, Services, Testimonials
  async function renderProfile() {
    const { settings } = await api('GET', '/api/admin/settings');
    const p = settings.profile || {};
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Owner Profile &amp; Resume Data</h3>
        <form id="profile-form" class="admin-form">
          <div class="grid-2">
            <label>Full Name <input name="name" value="${esc(p.name || '')}" /></label>
            <label>Professional Title <input name="title" value="${esc(p.title || '')}" /></label>
          </div>
          <div class="grid-2">
            <label>Email <input name="email" value="${esc(p.email || '')}" /></label>
            <label>Availability Status <input name="availabilityStatus" value="${esc(p.availabilityStatus || '')}" /></label>
          </div>
          <label>Biography <textarea name="bio" rows="3">${esc(p.bio || '')}</textarea></label>
          <label>Skills JSON <textarea name="skillsJson" rows="4" style="font-family:monospace">${esc(JSON.stringify(p.skills || [], null, 2))}</textarea></label>
          <label>Experience JSON <textarea name="expJson" rows="4" style="font-family:monospace">${esc(JSON.stringify(p.experience || [], null, 2))}</textarea></label>
          <label>Services JSON <textarea name="svcJson" rows="4" style="font-family:monospace">${esc(JSON.stringify(p.services || [], null, 2))}</textarea></label>
          <button type="submit" class="btn btn-primary" style="width:max-content">Save Profile</button>
        </form>
      </div>
    `;
    document.getElementById('profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await api('PUT', '/api/admin/settings', {
        profile: {
          ...p,
          name: fd.get('name'),
          title: fd.get('title'),
          email: fd.get('email'),
          availabilityStatus: fd.get('availabilityStatus'),
          bio: fd.get('bio'),
          skills: JSON.parse(fd.get('skillsJson') || '[]'),
          experience: JSON.parse(fd.get('expJson') || '[]'),
          services: JSON.parse(fd.get('svcJson') || '[]'),
        },
      });
      toast('Profile updated');
    });
  }

  // 8. Media Library
  async function renderMedia() {
    const { media, stats } = await api('GET', '/api/admin/media');
    contentEl.innerHTML = `
      <div class="panel">
        <div class="dropzone" id="media-dropzone">
          <strong>Drag &amp; Drop files here or click to upload</strong>
          <p class="muted">Supports images, videos, PDFs, and documents. (${stats.count} files &middot; ${Math.round(stats.totalBytes / 1024)} KB used)</p>
          <input type="file" id="media-input" multiple hidden />
        </div>
        <div class="media-grid">
          ${media
            .map(
              (m) => `
            <div class="media-card">
              ${m.mimeType?.startsWith('image/') ? `<img src="${esc(m.url)}" alt="${esc(m.altText)}" />` : `<div style="height:130px;display:grid;place-items:center" class="muted">${esc(m.mimeType)}</div>`}
              <div style="padding:.65rem">
                <div style="font-size:.82rem;word-break:break-all">${esc(m.filename)}</div>
                <div style="display:flex;gap:.35rem;margin-top:.5rem">
                  <button class="btn btn-sm js-copy-url" data-url="${esc(m.url)}">Copy URL</button>
                  <button class="btn btn-sm btn-danger js-del-media" data-id="${m._id}">Del</button>
                </div>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
    const dz = document.getElementById('media-dropzone');
    const inp = document.getElementById('media-input');
    dz.addEventListener('click', () => inp.click());
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    const uploadFiles = async (files) => {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      await api('POST', '/api/admin/media/upload', fd);
      toast('Files uploaded');
      renderMedia();
    };
    dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('dragover'); uploadFiles(e.dataTransfer.files); });
    inp.addEventListener('change', () => uploadFiles(inp.files));
    contentEl.querySelectorAll('.js-copy-url').forEach((b) => b.addEventListener('click', () => { navigator.clipboard.writeText(b.dataset.url); toast('URL copied'); }));
    contentEl.querySelectorAll('.js-del-media').forEach((b) => b.addEventListener('click', async () => { await api('DELETE', `/api/admin/media/${b.dataset.id}`); toast('Deleted'); renderMedia(); }));
  }

  // 9. Contact Inbox
  async function renderInbox() {
    const { messages } = await api('GET', '/api/admin/inbox');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Contact Submissions (${messages.length})</h3>
        <table class="admin-table"><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          ${messages.map((m) => `<tr><td>${esc(m.name)}<br/><span class="muted">${esc(m.email)}</span></td><td>${esc(m.subject)}</td><td>${esc(m.message)}</td><td><span class="badge">${esc(m.status)}</span></td><td><button class="btn btn-sm js-read-msg" data-id="${m._id}">Mark Read</button> <button class="btn btn-sm btn-danger js-del-msg" data-id="${m._id}">Delete</button></td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
    contentEl.querySelectorAll('.js-read-msg').forEach((b) => b.addEventListener('click', async () => { await api('PUT', `/api/admin/inbox/${b.dataset.id}`, { status: 'read' }); renderInbox(); }));
    contentEl.querySelectorAll('.js-del-msg').forEach((b) => b.addEventListener('click', async () => { await api('DELETE', `/api/admin/inbox/${b.dataset.id}`); renderInbox(); }));
  }

  // 10. Navigation
  async function renderNavigation() {
    const { items } = await api('GET', '/api/admin/navigation');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Header &amp; Footer Navigation (JSON)</h3>
        <form id="nav-form" class="admin-form">
          <textarea name="itemsJson" rows="14" style="font-family:monospace">${esc(JSON.stringify(items, null, 2))}</textarea>
          <button type="submit" class="btn btn-primary" style="width:max-content">Save Navigation</button>
        </form>
      </div>
    `;
    document.getElementById('nav-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('PUT', '/api/admin/navigation', { items: JSON.parse(e.target.itemsJson.value) });
      toast('Navigation saved');
    });
  }

  // 11. Themes & Advanced Theme Editor
  async function renderThemes() {
    const { themes, activeTheme } = await api('GET', '/api/admin/themes');
    let current = themes.find((t) => t.slug === activeTheme) || themes[0];

    function draw() {
      const tk = current.tokens || {};
      contentEl.innerHTML = `
        <div class="panel" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem">
          <label style="margin:0">Editing Theme:
            <select id="th-select">${themes.map((t) => `<option value="${esc(t.slug)}" ${t.slug === current.slug ? 'selected' : ''}>${esc(t.name)} ${t.slug === activeTheme ? '(Active)' : ''}</option>`).join('')}</select>
          </label>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button id="th-dup-btn" class="btn btn-sm">Duplicate</button>
            <button id="th-export-btn" class="btn btn-sm">Export JSON</button>
            <button id="th-import-btn" class="btn btn-sm">Import JSON</button>
            ${current.isSystem ? `<button id="th-reset-btn" class="btn btn-sm">Reset Default</button>` : ''}
            <button id="th-activate-btn" class="btn btn-primary btn-sm">Save &amp; Activate</button>
          </div>
        </div>
        <div class="panel">
          <form id="th-form" class="admin-form">
            <div class="grid-3">
              <label>Primary Color <input type="color" name="primaryColor" value="${esc(tk.primaryColor || '#0f172a')}" /></label>
              <label>Secondary Color <input type="color" name="secondaryColor" value="${esc(tk.secondaryColor || '#2563eb')}" /></label>
              <label>Background Color <input type="color" name="backgroundColor" value="${esc(tk.backgroundColor || '#ffffff')}" /></label>
              <label>Text Color <input type="color" name="textColor" value="${esc(tk.textColor || '#0f172a')}" /></label>
              <label>Border Radius <input type="text" name="borderRadius" value="${esc(tk.borderRadius || '10px')}" /></label>
              <label>Page Width <input type="text" name="pageWidth" value="${esc(tk.pageWidth || '1120px')}" /></label>
              <label>Section Spacing <input type="text" name="sectionSpacing" value="${esc(tk.sectionSpacing || '72px')}" /></label>
              <label>Nav Style <select name="navStyle"><option value="glass" ${tk.navStyle === 'glass' ? 'selected' : ''}>Glass</option><option value="solid" ${tk.navStyle === 'solid' ? 'selected' : ''}>Solid</option><option value="minimal" ${tk.navStyle === 'minimal' ? 'selected' : ''}>Minimal</option></select></label>
              <label>Card Design <select name="cardDesign"><option value="bordered" ${tk.cardDesign === 'bordered' ? 'selected' : ''}>Bordered</option><option value="elevated" ${tk.cardDesign === 'elevated' ? 'selected' : ''}>Elevated</option><option value="flat" ${tk.cardDesign === 'flat' ? 'selected' : ''}>Flat</option><option value="glass" ${tk.cardDesign === 'glass' ? 'selected' : ''}>Glass</option></select></label>
            </div>
            <label>Custom CSS <textarea name="customCss" rows="4" style="font-family:monospace">${esc(tk.customCss || '')}</textarea></label>
          </form>
        </div>
      `;
      document.getElementById('th-select').addEventListener('change', (e) => {
        current = themes.find((t) => t.slug === e.target.value);
        draw();
      });
      document.getElementById('th-activate-btn').addEventListener('click', async () => {
        const fd = Object.fromEntries(new FormData(document.getElementById('th-form')).entries());
        await api('PUT', `/api/admin/themes/${current.slug}`, { tokens: { ...current.tokens, ...fd }, activate: true });
        toast('Theme saved & activated');
        renderThemes();
      });
      document.getElementById('th-dup-btn').addEventListener('click', async () => {
        const name = prompt('New theme name:', `${current.name} Custom`);
        if (!name) return;
        await api('POST', '/api/admin/themes', { name, mode: current.mode, tokens: current.tokens });
        toast('Theme duplicated');
        renderThemes();
      });
      document.getElementById('th-export-btn').addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `theme-${current.slug}.json`;
        a.click();
      });
      document.getElementById('th-import-btn').addEventListener('click', async () => {
        const jsonStr = prompt('Paste theme JSON:');
        if (!jsonStr) return;
        const parsed = JSON.parse(jsonStr);
        await api('POST', '/api/admin/themes', { name: parsed.name || 'Imported Theme', mode: parsed.mode || 'light', tokens: parsed.tokens || {} });
        toast('Theme imported');
        renderThemes();
      });
      const resetBtn = document.getElementById('th-reset-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
          await api('POST', `/api/admin/themes/${current.slug}/reset`);
          toast('Theme reset to default');
          renderThemes();
        });
      }
    }
    draw();
  }

  // 12. Templates
  async function renderTemplates() {
    const { templates, activeTemplate } = await api('GET', '/api/admin/templates');
    contentEl.innerHTML = `
      <div class="grid-3">
        ${templates
          .map(
            (t) => `
          <div class="panel">
            <h3>${esc(t.name)} ${t.slug === activeTemplate ? '<span class="badge badge-ok">Active</span>' : ''}</h3>
            <p class="muted">${esc(t.description)}</p>
            <button class="btn btn-primary btn-sm js-act-tpl" data-slug="${esc(t.slug)}">Activate Layout</button>
          </div>`
          )
          .join('')}
      </div>
    `;
    contentEl.querySelectorAll('.js-act-tpl').forEach((b) => b.addEventListener('click', async () => {
      await api('POST', `/api/admin/templates/${b.dataset.slug}/activate`);
      toast('Template activated without altering content');
      renderTemplates();
    }));
  }

  // 13. Analytics
  async function renderAnalytics() {
    const a = await api('GET', '/api/admin/analytics?days=30');
    contentEl.innerHTML = `
      <div class="stats-row">
        <div class="stat-box"><div class="muted">Total Views (30d)</div><div class="val">${a.totalViews}</div></div>
        <div class="stat-box"><div class="muted">Unique Visitors</div><div class="val">${a.uniqueVisitors}</div></div>
      </div>
      <div class="grid-2">
        <div class="panel"><h3>Popular Pages</h3><table class="admin-table"><tbody>${(a.popularPages || []).map((p) => `<tr><td>${esc(p.path)}</td><td>${p.views}</td></tr>`).join('')}</tbody></table></div>
        <div class="panel"><h3>Top Referrers</h3><table class="admin-table"><tbody>${(a.referrers || []).map((r) => `<tr><td>${esc(r.referrer)}</td><td>${r.count}</td></tr>`).join('')}</tbody></table></div>
        <div class="panel"><h3>Devices</h3><table class="admin-table"><tbody>${(a.devices || []).map((d) => `<tr><td>${esc(d.device)}</td><td>${d.count}</td></tr>`).join('')}</tbody></table></div>
        <div class="panel"><h3>Browsers</h3><table class="admin-table"><tbody>${(a.browsers || []).map((b) => `<tr><td>${esc(b.browser)}</td><td>${b.count}</td></tr>`).join('')}</tbody></table></div>
      </div>
    `;
  }

  // 14. SEO
  async function renderSeo() {
    const { settings } = await api('GET', '/api/admin/settings');
    const seo = settings.seo || {};
    contentEl.innerHTML = `
      <div class="panel">
        <h3>SEO &amp; Search Console</h3>
        <p class="muted">Sitemap: <a href="/sitemap.xml" target="_blank">/sitemap.xml</a> &middot; Robots: <a href="/robots.txt" target="_blank">/robots.txt</a> &middot; RSS: <a href="/rss.xml" target="_blank">/rss.xml</a></p>
        <form id="seo-form" class="admin-form">
          <label>Google Search Console Verification Token <input name="googleVerification" value="${esc(seo.googleVerification || '')}" /></label>
          <label>Default Open Graph Image URL <input name="defaultOgImage" value="${esc(seo.defaultOgImage || '')}" /></label>
          <button type="submit" class="btn btn-primary" style="width:max-content">Save SEO Settings</button>
        </form>
      </div>
    `;
    document.getElementById('seo-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      await api('PUT', '/api/admin/settings', { seo: { ...seo, ...fd } });
      toast('SEO settings saved');
    });
  }

  // 15. Users, Roles & 2FA
  async function renderUsers() {
    const [{ users, roles }, me] = await Promise.all([api('GET', '/api/admin/users'), api('GET', '/api/auth/me')]);
    contentEl.innerHTML = `
      <div class="grid-2">
        <div class="panel">
          <h3>Two-Factor Authentication (2FA)</h3>
          <p>Status: <strong>${me.user.twoFactorEnabled ? 'Enabled' : 'Disabled'}</strong></p>
          ${me.user.twoFactorEnabled ? `<button id="disable-2fa" class="btn btn-danger btn-sm">Disable 2FA</button>` : `<button id="setup-2fa" class="btn btn-primary btn-sm">Setup TOTP 2FA</button><div id="tfa-box" style="margin-top:1rem"></div>`}
        </div>
        <div class="panel">
          <h3>Invite / Create User</h3>
          <form id="new-user-form" class="admin-form">
            <input name="fullName" placeholder="Full Name" required />
            <input name="username" placeholder="Username" required />
            <input name="email" type="email" placeholder="Email" required />
            <input name="password" type="password" placeholder="Password (min 8)" required />
            <select name="role">${roles.map((r) => `<option value="${esc(r.slug)}">${esc(r.name)}</option>`).join('')}</select>
            <button type="submit" class="btn btn-primary">Create User</button>
          </form>
        </div>
      </div>
      <div class="panel">
        <h3>Users</h3>
        <table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead><tbody>
          ${users.map((u) => `<tr><td>${esc(u.fullName)}</td><td>${esc(u.email)}</td><td>${esc(u.role)}</td><td>${esc(u.status)}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
    document.getElementById('new-user-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('POST', '/api/admin/users', Object.fromEntries(new FormData(e.target).entries()));
      toast('User created');
      renderUsers();
    });
    const setupBtn = document.getElementById('setup-2fa');
    if (setupBtn) {
      setupBtn.addEventListener('click', async () => {
        const d = await api('POST', '/api/auth/2fa/setup');
        document.getElementById('tfa-box').innerHTML = `
          <p>Secret: <code>${esc(d.secret)}</code></p>
          <input id="tfa-code" placeholder="Enter 6-digit code" />
          <button id="tfa-verify" class="btn btn-primary btn-sm" style="margin-top:.5rem">Verify &amp; Enable</button>
        `;
        document.getElementById('tfa-verify').addEventListener('click', async () => {
          const r = await api('POST', '/api/auth/2fa/enable', { code: document.getElementById('tfa-code').value });
          alert('2FA Enabled! Save your recovery codes:\n' + r.recoveryCodes.join('\n'));
          renderUsers();
        });
      });
    }
    const disBtn = document.getElementById('disable-2fa');
    if (disBtn) {
      disBtn.addEventListener('click', async () => {
        await api('POST', '/api/auth/2fa/disable');
        toast('2FA disabled');
        renderUsers();
      });
    }
  }

  // 16. Emails & Logs
  async function renderEmails() {
    const { templates, logs } = await api('GET', '/api/admin/emails');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Send Test Email</h3>
        <div style="display:flex;gap:.5rem"><input id="test-email-to" placeholder="recipient@example.com" /><button id="send-test-email" class="btn btn-primary btn-sm">Send Test</button></div>
      </div>
      <div class="panel">
        <h3>Email Templates</h3>
        ${templates.map((t) => `<div style="margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--a-border)"><strong>${esc(t.name)}</strong> (<code>${esc(t.key)}</code>)<p class="muted">${esc(t.subject)}</p></div>`).join('')}
      </div>
      <div class="panel">
        <h3>Delivery Logs</h3>
        <table class="admin-table"><thead><tr><th>Template</th><th>To</th><th>Status</th><th>Date</th></tr></thead><tbody>
          ${logs.map((l) => `<tr><td>${esc(l.templateKey)}</td><td>${esc(l.to)}</td><td>${esc(l.status)}</td><td>${new Date(l.createdAt).toLocaleString()}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
    document.getElementById('send-test-email').addEventListener('click', async () => {
      await api('POST', '/api/admin/emails/test', { to: document.getElementById('test-email-to').value });
      toast('Test email sent');
    });
  }

  // 17. Backups & Restore
  async function renderBackups() {
    const { history } = await api('GET', '/api/admin/backups');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Create &amp; Download Backup</h3>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm js-exp-bk" data-type="full">Full Website Backup</button>
          <button class="btn btn-sm js-exp-bk" data-type="config">Config Backup</button>
          <button class="btn btn-sm js-exp-bk" data-type="themes">Themes Backup</button>
        </div>
      </div>
      <div class="panel">
        <h3>Restore from Backup JSON</h3>
        <input type="file" id="restore-file" accept=".json" />
        <button id="restore-btn" class="btn btn-danger btn-sm">Validate &amp; Restore</button>
      </div>
      <div class="panel">
        <h3>Backup History</h3>
        <table class="admin-table"><thead><tr><th>Type</th><th>Documents</th><th>By</th><th>Date</th></tr></thead><tbody>
          ${history.map((h) => `<tr><td>${esc(h.type)}</td><td>${h.totalDocuments}</td><td>${esc(h.createdBy)}</td><td>${new Date(h.createdAt).toLocaleString()}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
    contentEl.querySelectorAll('.js-exp-bk').forEach((b) => b.addEventListener('click', async () => {
      const { backup } = await api('POST', '/api/admin/backups/export', { type: b.dataset.type });
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `sakxu-backup-${b.dataset.type}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      toast('Backup exported');
      renderBackups();
    }));
    document.getElementById('restore-btn').addEventListener('click', async () => {
      const file = document.getElementById('restore-file').files[0];
      if (!file) return alert('Select a backup JSON file first.');
      const payload = JSON.parse(await file.text());
      const check = await api('POST', '/api/admin/backups/restore', { payload, confirmed: false });
      if (!check.valid) return alert(check.error);
      if (!confirm('Backup is valid. Overwrite existing collections with this backup?')) return;
      await api('POST', '/api/admin/backups/restore', { payload, confirmed: true });
      toast('Backup restored successfully');
    });
  }

  // 18. Audit Logs
  async function renderLogs() {
    const { logs } = await api('GET', '/api/admin/logs');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>System &amp; Security Audit Logs</h3>
        <table class="admin-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>IP</th></tr></thead><tbody>
          ${logs.map((l) => `<tr><td>${new Date(l.createdAt).toLocaleString()}</td><td>${esc(l.actorName)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td><td>${esc(l.ip)}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `;
  }

  // 19. Website Settings
  async function renderSettings() {
    const { settings } = await api('GET', '/api/admin/settings');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>General Website Settings</h3>
        <form id="settings-form" class="admin-form">
          <div class="grid-2">
            <label>Site Name <input name="siteName" value="${esc(settings.siteName || '')}" /></label>
            <label>Site URL <input name="siteUrl" value="${esc(settings.siteUrl || '')}" /></label>
          </div>
          <label>Site Description <textarea name="siteDescription" rows="2">${esc(settings.siteDescription || '')}</textarea></label>
          <div class="grid-2">
            <label>Logo URL <input name="logoUrl" value="${esc(settings.logoUrl || '')}" /></label>
            <label>Favicon URL <input name="faviconUrl" value="${esc(settings.faviconUrl || '')}" /></label>
          </div>
          <div class="grid-3">
            <label style="display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="maintenanceMode" style="width:auto" ${settings.maintenanceMode ? 'checked' : ''} /> Maintenance Mode</label>
            <label style="display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="comingSoonMode" style="width:auto" ${settings.comingSoonMode ? 'checked' : ''} /> Coming Soon Mode</label>
            <label style="display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="analyticsEnabled" style="width:auto" ${settings.analyticsEnabled !== false ? 'checked' : ''} /> Enable Analytics</label>
          </div>
          <button type="submit" class="btn btn-primary" style="width:max-content">Save Settings</button>
        </form>
      </div>
    `;
    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await api('PUT', '/api/admin/settings', {
        siteName: fd.get('siteName'),
        siteUrl: fd.get('siteUrl'),
        siteDescription: fd.get('siteDescription'),
        logoUrl: fd.get('logoUrl'),
        faviconUrl: fd.get('faviconUrl'),
        maintenanceMode: fd.get('maintenanceMode') === 'on',
        comingSoonMode: fd.get('comingSoonMode') === 'on',
        analyticsEnabled: fd.get('analyticsEnabled') === 'on',
      });
      toast('Settings saved');
    });
  }

  // 20. Multilingual Translations
  async function renderI18n() {
    const { locales } = await api('GET', '/api/admin/translations');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Configured Languages (${locales.length})</h3>
        ${locales.map((l) => `<div style="margin-bottom:1rem"><strong>${esc(l.name)} (${esc(l.locale)})</strong><pre style="font-size:.8rem">${esc(JSON.stringify(l.strings, null, 2))}</pre></div>`).join('')}
      </div>
    `;
  }

  // 21. System Info
  async function renderSystem() {
    const sys = await api('GET', '/api/admin/system');
    contentEl.innerHTML = `
      <div class="panel">
        <h3>Runtime &amp; Database Information</h3>
        <pre style="font-family:monospace;font-size:.86rem">${esc(JSON.stringify(sys, null, 2))}</pre>
      </div>
    `;
  }

  // Initial load
  loadView('overview');
})();
