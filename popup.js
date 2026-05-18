// popup.js — HlBookmark

const STORAGE_KEY = 'hl_bookmarks';
const MAX_BOOKMARKS = 50;

// ── Storage helpers ───────────────────────────────────────────────────────────

function getBookmarks() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}

function saveBookmarks(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

// ── Formatters ────────────────────────────────────────────────────────────────

function formatTime(ts) {
  const diff = Date.now() - ts;
  if (diff < 60_000)         return 'just now';
  if (diff < 3_600_000)      return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000)     return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function scrollPct(scrollY, pageHeight) {
  if (!pageHeight) return '0%';
  const viewH = 800; // fallback; popup doesn't know page viewport
  const pct = Math.round((scrollY / Math.max(pageHeight - viewH, pageHeight * 0.1)) * 100);
  return `${Math.min(100, Math.max(0, pct))}%`;
}

function getDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

function faviconUrl(url) {
  try { return `https://www.google.com/s2/favicons?domain=${new URL(url).origin}&sz=32`; }
  catch { return null; }
}

function escHtml(s) {
  return String(s)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Toast ─────────────────────────────────────────────────────────────────────

let _toastTimer;

function showToast(msg) {
  const toast = document.getElementById('toast');
  const text  = document.getElementById('toast-text');
  if (text) text.textContent = msg;
  toast.classList.add('visible');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800);
}

// ── View switching ────────────────────────────────────────────────────────────

function showMenu() {
  document.getElementById('view-menu').classList.add('active');
  document.getElementById('view-bookmarks').classList.remove('active');
}

function showBookmarks() {
  document.getElementById('view-menu').classList.remove('active');
  document.getElementById('view-bookmarks').classList.add('active');
  document.getElementById('bm-search').value = '';
  renderBookmarks('');
}

// ── Save ──────────────────────────────────────────────────────────────────────

document.getElementById('btn-save').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'GET_SCROLL' }, (response) => {
    if (!response?.data) { showToast('⚠ Could not read page info.'); return; }

    const { scrollY, scrollX, pageHeight, title, url } = response.data;
    const bookmarks = getBookmarks().filter(b => b.url !== url); // dedup

    const entry = {
      id:        Date.now().toString(),
      url,
      title:     title || getDomain(url),
      scrollY:   scrollY  || 0,
      scrollX:   scrollX  || 0,
      pageHeight: pageHeight || 0,
      savedAt:   Date.now()
    };

    saveBookmarks([entry, ...bookmarks].slice(0, MAX_BOOKMARKS));

    const pct = scrollPct(scrollY, pageHeight);
    showToast(`Saved at ${pct} — "${entry.title.slice(0, 38)}"`);
  });
});

// ── Open / Back ───────────────────────────────────────────────────────────────

document.getElementById('btn-open').addEventListener('click', showBookmarks);
document.getElementById('btn-back').addEventListener('click', showMenu);

// ── Search ────────────────────────────────────────────────────────────────────

document.getElementById('bm-search').addEventListener('input', (e) => {
  renderBookmarks(e.target.value.trim().toLowerCase());
});

// ── Render ────────────────────────────────────────────────────────────────────

function renderBookmarks(filter = '') {
  const list    = document.getElementById('bm-list');
  const countEl = document.getElementById('bm-count');
  let bookmarks = getBookmarks();

  countEl.textContent = `${bookmarks.length} saved`;

  if (filter) {
    bookmarks = bookmarks.filter(b =>
      b.title.toLowerCase().includes(filter) ||
      b.url.toLowerCase().includes(filter)
    );
  }

  if (bookmarks.length === 0) {
    list.innerHTML = `
      <div class="bm-empty">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <div class="empty-title">${filter ? 'No results' : 'No bookmarks yet'}</div>
        <div class="empty-desc">${filter ? 'Try a different search term.' : 'Bookmark any page to see it here.'}</div>
      </div>`;
    return;
  }

  list.innerHTML = '';

  bookmarks.forEach(bm => {
    const item = document.createElement('div');
    item.className = 'bm-item';

    const pct    = scrollPct(bm.scrollY, bm.pageHeight);
    const fav    = faviconUrl(bm.url);
    const domain = getDomain(bm.url);
    const time   = formatTime(bm.savedAt);

    item.innerHTML = `
      <div class="bm-fav">
        ${fav
          ? `<img src="${fav}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"/>
             <svg style="display:none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>`
        }
      </div>
      <div class="bm-body">
        <div class="bm-title" title="${escHtml(bm.title)}">${escHtml(bm.title)}</div>
        <div class="bm-row2">
          <span class="bm-domain" title="${escHtml(bm.url)}">${escHtml(domain)}</span>
          <span class="pill pill-blue">↕ ${pct}</span>
          <span class="pill pill-gray">${time}</span>
        </div>
      </div>
      <button class="del-btn" title="Delete" data-id="${bm.id}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6l-1 14H6L5 6"/>
          <path d="M10 11v6M14 11v6"/>
          <path d="M9 6V4h6v2"/>
        </svg>
      </button>
    `;

    // Navigate + restore scroll
    item.addEventListener('click', (e) => {
      if (e.target.closest('.del-btn')) return;
      openBookmark(bm);
    });

    // Delete
    item.querySelector('.del-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteBookmark(bm.id);
      renderBookmarks(document.getElementById('bm-search').value.trim().toLowerCase());
    });

    list.appendChild(item);
  });
}

// ── Delete ────────────────────────────────────────────────────────────────────

function deleteBookmark(id) {
  saveBookmarks(getBookmarks().filter(b => b.id !== id));
  const countEl = document.getElementById('bm-count');
  countEl.textContent = `${getBookmarks().length} saved`;
}

// ── Open / Restore scroll ─────────────────────────────────────────────────────

function openBookmark(bm) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab) return;

    if (tab.url === bm.url) {
      // Same page — just scroll
      chrome.tabs.sendMessage(tab.id, { type: 'RESTORE_SCROLL', scrollY: bm.scrollY, scrollX: bm.scrollX });
      window.close();
      return;
    }

    // Navigate then restore
    chrome.tabs.update(tab.id, { url: bm.url }, (updated) => {
      const payload = { tabId: updated.id, scrollY: bm.scrollY, scrollX: bm.scrollX };

      const onUpdated = (tabId, info) => {
        if (tabId !== payload.tabId || info.status !== 'complete') return;
        chrome.tabs.onUpdated.removeListener(onUpdated);
        setTimeout(() => {
          chrome.tabs.sendMessage(payload.tabId, {
            type: 'RESTORE_SCROLL',
            scrollY: payload.scrollY,
            scrollX: payload.scrollX
          });
        }, 450);
      };

      chrome.tabs.onUpdated.addListener(onUpdated);
    });

    window.close();
  });
}
