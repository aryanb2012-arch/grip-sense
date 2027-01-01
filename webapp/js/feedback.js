const STORAGE_KEY = 'grip_sense_feedback_v1';

export function initFeedbackSystem({ getCurrentCad, showToast }) {
  const form = document.getElementById('feedback-form');
  const logList = document.getElementById('feedback-log-list');
  const countBadges = [
    document.getElementById('feedback-count'),
    document.getElementById('nav-feedback-badge'),
    document.getElementById('strip-feedback-count'),
  ].filter(Boolean);

  const exportJsonBtn = document.getElementById('export-feedback-json');
  const exportCsvBtn = document.getElementById('export-feedback-csv');
  const clearLogBtn = document.getElementById('clear-feedback-log');

  // Slide-over Drawer Controls
  const drawer = document.getElementById('feedback-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const closeBtn = document.getElementById('btn-close-drawer');
  const fbTabs = document.querySelectorAll('[data-fb-tab]');
  const paneForm = document.getElementById('fb-pane-form');
  const paneLog = document.getElementById('fb-pane-log');

  function setDrawerTab(tabName) {
    fbTabs.forEach((t) => t.classList.toggle('active', t.dataset.fbTab === tabName));
    paneForm.style.display = tabName === 'form' ? 'block' : 'none';
    paneLog.style.display = tabName === 'log' ? 'flex' : 'none';
  }

  function openDrawer(tabName = 'form') {
    setDrawerTab(tabName);
    drawer.classList.add('open');
    backdrop.classList.add('open');
  }

  function closeDrawer() {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
  }

  document.querySelectorAll('.js-open-feedback').forEach((el) => {
    el.addEventListener('click', () => openDrawer('form'));
  });

  document.querySelectorAll('.js-open-feedback-log').forEach((el) => {
    el.addEventListener('click', () => openDrawer('log'));
  });

  closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) {
      closeDrawer();
    }
  });

  fbTabs.forEach((btn) => {
    btn.addEventListener('click', () => setDrawerTab(btn.dataset.fbTab));
  });

  const ratings = {
    ergonomics: 5,
    clarity: 5,
    recommend: 5,
  };

  // Wire up accessible 1-5 pill rating buttons
  document.querySelectorAll('.rating-group').forEach((group) => {
    const key = group.dataset.ratingKey;
    const buttons = group.querySelectorAll('.rating-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.value);
        ratings[key] = val;
        buttons.forEach((b) => b.classList.toggle('selected', Number(b.dataset.value) === val));
      });
    });
  });

  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveEntries(entries) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }

  function renderLog() {
    const entries = loadEntries();
    countBadges.forEach((el) => {
      el.textContent = `${entries.length}`;
    });

    if (entries.length === 0) {
      logList.innerHTML = `<div class="log-empty">No tester feedback recorded on this device yet. Submit the form to log a session and export JSON/CSV.</div>`;
      return;
    }

    logList.innerHTML = entries
      .slice()
      .reverse()
      .map((item) => {
        const dateStr = new Date(item.timestamp).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const cadSummary = item.cadSnapshot
          ? ` | ${item.cadSnapshot.totalLength ?? item.cadSnapshot.outerDiameter ?? '—'}mm · MCP ${item.cadSnapshot.mcp}° / PIP ${item.cadSnapshot.pip}°`
          : '';
        return `
          <article class="log-item">
            <div class="log-item-top">
              <span class="log-role">${escapeHtml(item.role)}</span>
              <span class="log-date">${escapeHtml(dateStr)}</span>
            </div>
            <div class="log-scores">
              Comfort: ${item.ratings.ergonomics}/5 · Clarity: ${item.ratings.clarity}/5 · Recommend: ${item.ratings.recommend}/5${escapeHtml(cadSummary)}
            </div>
            <p class="log-comment">${escapeHtml(item.comments || 'No written comment provided.')}</p>
          </article>
        `;
      })
      .join('');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('fb-name').value.trim() || 'Anonymous Tester';
    const role = document.getElementById('fb-role').value;
    const comments = document.getElementById('fb-comments').value.trim();
    const attachParams = document.getElementById('fb-attach-params').checked;

    const cadSnapshot = attachParams ? getCurrentCad() : null;

    const entry = {
      id: `fb_${Date.now()}`,
      timestamp: new Date().toISOString(),
      name,
      role,
      ratings: { ...ratings },
      comments,
      cadSnapshot,
    };

    const entries = loadEntries();
    entries.push(entry);
    saveEntries(entries);
    renderLog();

    // Populate hidden fields & attempt background Netlify Forms POST when applicable
    document.getElementById('nf-ratings').value = JSON.stringify(entry.ratings);
    document.getElementById('nf-cad').value = cadSnapshot ? JSON.stringify(cadSnapshot) : 'none';
    try {
      const formData = new FormData(form);
      await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(formData).toString(),
      });
    } catch {
      // Expected on non-Netlify static hosts — local log already saved
    }

    form.reset();
    document.getElementById('fb-attach-params').checked = true;
    setDrawerTab('log');
    showToast('Feedback saved! Thank you for testing Grip Sense.');
  });

  exportJsonBtn.addEventListener('click', () => {
    const entries = loadEntries();
    if (!entries.length) {
      showToast('No feedback entries to export yet.');
      return;
    }
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `grip-sense-feedback-${dateStamp()}.json`);
    showToast(`Exported ${entries.length} feedback record(s) as JSON.`);
  });

  exportCsvBtn.addEventListener('click', () => {
    const entries = loadEntries();
    if (!entries.length) {
      showToast('No feedback entries to export yet.');
      return;
    }
    const headers = [
      'timestamp',
      'name',
      'role',
      'ergonomics_rating',
      'clarity_rating',
      'recommend_rating',
      'mcp_deg',
      'pip_deg',
      'dip_deg',
      'outer_diameter_mm',
      'comments',
    ];
    const rows = entries.map((e) => [
      e.timestamp,
      e.name,
      e.role,
      e.ratings.ergonomics,
      e.ratings.clarity,
      e.ratings.recommend,
      e.cadSnapshot ? e.cadSnapshot.mcp : '',
      e.cadSnapshot ? e.cadSnapshot.pip : '',
      e.cadSnapshot ? e.cadSnapshot.dip : '',
      e.cadSnapshot ? e.cadSnapshot.outerDiameter : '',
      e.comments,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `grip-sense-feedback-${dateStamp()}.csv`);
    showToast(`Exported ${entries.length} feedback record(s) as CSV.`);
  });

  clearLogBtn.addEventListener('click', () => {
    if (loadEntries().length === 0) return;
    localStorage.removeItem(STORAGE_KEY);
    renderLog();
    showToast('Cleared local feedback log.');
  });

  renderLog();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
