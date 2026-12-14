import {
  TRIP_CONFIG,
  UI_TEXT,
  OVERVIEW_CARDS,
  CASH_INSTALLMENTS,
  GALLERIES,
  DAYS,
  VINWONDERS_RULES,
  VINWONDERS_MAP_ZONES,
  RESTAURANTS,
  PRACTICAL_SPOTS,
  CHECKLIST_GROUPS,
} from './data.js';

const STORAGE_KEYS = {
  lang: 'pq26_lang',
  fontLg: 'pq26_font_lg',
  cash: 'pq26_cash',
  rate: 'pq26_rate',
  checklist: 'pq26_checklist',
  gallery: 'pq26_gallery',
};

const TAB_ORDER = [
  { id: 'overview', icon: '🏠' },
  { id: 'day1', icon: '🌅' },
  { id: 'day2', icon: '🚡' },
  { id: 'day3', icon: '🎢' },
  { id: 'day4', icon: '✈️' },
  { id: 'parkmap', icon: '🗺️' },
  { id: 'food', icon: '🍜' },
  { id: 'checklist', icon: '✅' },
];

const state = {
  lang: loadJson(STORAGE_KEYS.lang, 'zh') === 'en' ? 'en' : 'zh',
  fontLg: localStorage.getItem(STORAGE_KEYS.fontLg) === '1',
  tab: parseHashTab() || 'overview',
  activeGalleryId: loadJson(STORAGE_KEYS.gallery, 'sunset-town'),
  cashPaid: normalizeCash(loadJson(STORAGE_KEYS.cash, [false, false, false])),
  rate: normalizeRate(loadJson(STORAGE_KEYS.rate, TRIP_CONFIG.defaultRateVndPerMyr)),
  vndValue: 180000,
  checklist: loadJson(STORAGE_KEYS.checklist, {}),
  confirmReset: false,
  lightbox: {
    open: false,
    photos: [],
    index: 0,
  },
  menuModal: {
    open: false,
    restaurantId: null,
  },
  mapZoom: 1,
  offlineReady: false,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
};

let deferredInstallPrompt = null;

let toastTimer = null;
let countdownTimer = null;

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

function normalizeCash(arr) {
  if (!Array.isArray(arr) || arr.length !== 3) return [false, false, false];
  return arr.map(Boolean);
}

function normalizeRate(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : TRIP_CONFIG.defaultRateVndPerMyr;
}

function parseHashTab() {
  const hash = (window.location.hash || '').replace(/^#/, '').trim();
  return TAB_ORDER.some((t) => t.id === hash) ? hash : null;
}

function t(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[state.lang] ?? obj.zh ?? obj.en ?? '';
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderBold(str) {
  const safe = escapeHtml(str);
  return safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function ui() {
  return UI_TEXT[state.lang];
}

function applyRootPreferences() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-Hans' : 'en';
  document.documentElement.classList.toggle('font-lg', state.fontLg);
  document.title =
    state.lang === 'zh'
      ? '富国岛 4天3夜 家庭全攻略 · Phu Quoc 2026'
      : 'Phu Quoc 4D3N Family Guide · Dec 18–21, 2026';

  const brandTitle = document.getElementById('brand-title');
  const brandSub = document.getElementById('brand-sub');
  const headerPdfBtn = document.getElementById('header-pdf-btn');
  const fontBtn = document.getElementById('font-toggle');
  const fontLabel = document.getElementById('font-toggle-label');
  const langZhBtn = document.getElementById('lang-zh');
  const langEnBtn = document.getElementById('lang-en');
  const footerNote = document.getElementById('footer-note');

  if (brandTitle) brandTitle.textContent = ui().brandTitle;
  if (brandSub) brandSub.textContent = ui().brandSub;
  if (headerPdfBtn) headerPdfBtn.textContent = ui().pdfHeaderBtn;
  if (fontBtn) fontBtn.setAttribute('aria-pressed', String(state.fontLg));
  if (fontLabel) fontLabel.textContent = state.fontLg ? ui().fontBtnActive : ui().fontBtn;
  if (langZhBtn) langZhBtn.classList.toggle('is-active', state.lang === 'zh');
  if (langEnBtn) langEnBtn.classList.toggle('is-active', state.lang === 'en');
  if (footerNote) footerNote.textContent = ui().footerNote;
}

function renderTabs() {
  const topTabs = document.getElementById('top-tabs');
  const bottomNav = document.getElementById('bottom-nav');
  if (!topTabs || !bottomNav) return;

  topTabs.innerHTML = TAB_ORDER.map((tab) => {
    const active = state.tab === tab.id;
    return `<button type="button" class="tab-pill ${active ? 'is-active' : ''}" role="tab" aria-selected="${active}" data-tab="${tab.id}">${tab.icon} ${escapeHtml(ui().tabs[tab.id].full)}</button>`;
  }).join('');

  bottomNav.innerHTML = TAB_ORDER.map((tab) => {
    const active = state.tab === tab.id;
    return `<button type="button" class="bnav-btn ${active ? 'is-active' : ''}" data-tab="${tab.id}" aria-current="${active ? 'page' : 'false'}">
      <span class="bnav-ico" aria-hidden="true">${tab.icon}</span>
      <span>${escapeHtml(ui().tabs[tab.id].short)}</span>
    </button>`;
  }).join('');
}

function renderCarouselSection(galleryId, showCategorySwitcher = false) {
  const gallery = GALLERIES.find((g) => g.id === galleryId) || GALLERIES[0];
  const switcherHtml = showCategorySwitcher
    ? `<div class="gallery-pills" role="tablist" aria-label="Gallery categories">
        ${GALLERIES.map(
          (g) =>
            `<button type="button" class="gallery-pill ${g.id === gallery.id ? 'is-active' : ''}" data-gallery-switch="${g.id}">${escapeHtml(t(g.tabLabel))}</button>`
        ).join('')}
      </div>`
    : '';

  const slidesHtml = gallery.photos
    .map(
      (p, idx) => `
      <article class="photo-slide" data-lightbox-gallery="${gallery.id}" data-lightbox-index="${idx}" tabindex="0" role="button" aria-label="${escapeHtml(t(p.caption))}">
        <div class="photo-thumb-wrap">
          <img src="${escapeHtml(p.src)}" alt="${escapeHtml(t(p.caption))}" loading="lazy" />
          <span class="photo-zoom-badge">🔍 ${idx + 1}/${gallery.photos.length}</span>
        </div>
        <div class="photo-caption">${escapeHtml(t(p.caption))}</div>
      </article>`
    )
    .join('');

  const dotsHtml = gallery.photos
    .map(
      (_, idx) =>
        `<button type="button" class="carousel-dot ${idx === 0 ? 'is-active' : ''}" data-dot-index="${idx}" aria-label="Slide ${idx + 1}"></button>`
    )
    .join('');

  return `
    <section class="section-block" data-carousel-section="${gallery.id}">
      <div class="section-head">
        <div>
          <h2 class="section-title">${escapeHtml(showCategorySwitcher ? ui().galleryTitle : t(gallery.title))}</h2>
          <p class="section-sub">${escapeHtml(ui().galleryHint)} · ${gallery.photos.length} ${escapeHtml(ui().photoCountUnit)}</p>
        </div>
      </div>
      ${switcherHtml}
      <div class="carousel-shell">
        <div class="carousel-track" data-carousel-track="${gallery.id}">
          ${slidesHtml}
        </div>
        <div class="carousel-controls">
          <div class="carousel-dots" data-carousel-dots="${gallery.id}">
            ${dotsHtml}
          </div>
          <div class="carousel-arrows">
            <button type="button" class="arrow-btn" data-carousel-prev="${gallery.id}" aria-label="${escapeHtml(ui().lightboxPrev)}">‹</button>
            <button type="button" class="arrow-btn" data-carousel-next="${gallery.id}" aria-label="${escapeHtml(ui().lightboxNext)}">›</button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderOverview() {
  const paidCount = state.cashPaid.filter(Boolean).length;
  const paidVndNum = CASH_INSTALLMENTS.reduce(
    (sum, inst, i) => sum + (state.cashPaid[i] ? inst.amountNum || 1000000 : 0),
    0
  );
  const totalVndNum = CASH_INSTALLMENTS.reduce(
    (sum, inst) => sum + (inst.amountNum || 1000000),
    0
  );
  const paidVnd = paidVndNum.toLocaleString('en-US');
  const totalVnd = totalVndNum.toLocaleString('en-US');
  const myrVal = state.vndValue / state.rate;

  return `
    <section class="hero-card">
      <img class="hero-bg" src="./images/la-festa-exterior.jpg" alt="${escapeHtml(ui().heroTitle)}" />
      <div class="hero-scrim"></div>
      <div class="hero-content">
        <span class="hero-badge">${escapeHtml(ui().heroBadge)}</span>
        <h1 class="hero-title">${escapeHtml(ui().heroTitle)}</h1>
        <p class="hero-dates">${escapeHtml(ui().heroDates)}</p>
        <div class="countdown-box" id="countdown-box">
          <div class="countdown-label">${escapeHtml(ui().countdownLabel)}</div>
          <div id="countdown-values"></div>
        </div>
      </div>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">${escapeHtml(ui().quickJumpTitle)}</h2>
      </div>
      <div class="day-jump-grid">
        ${DAYS.map(
          (d) => `
          <button type="button" class="day-jump-card" data-tab="${d.id}">
            <span class="day-jump-num">${escapeHtml(t(d.dateShort))}</span>
            <div class="day-jump-title">${escapeHtml(t(d.title))}</div>
          </button>`
        ).join('')}
      </div>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">${escapeHtml(ui().quickInfoTitle)}</h2>
      </div>
      <div class="cards-grid two-col">
        ${OVERVIEW_CARDS.map(
          (c) => `
          <article class="card">
            <div class="info-card-top">
              <span class="info-tag">${c.icon} ${escapeHtml(t(c.tag))}</span>
            </div>
            <h3 class="info-title">${escapeHtml(t(c.title))}</h3>
            <ul class="info-lines">
              ${c.lines[state.lang].map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
            </ul>
            <div class="card-actions">
              <button type="button" class="btn btn-copy" data-copy="${escapeHtml(c.copyText)}">📋 ${escapeHtml(ui().tapToCopy)}</button>
              ${
                c.mapsUrl
                  ? `<a class="btn btn-maps" href="${escapeHtml(c.mapsUrl)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(t(c.mapsLabel))}</a>`
                  : ''
              }
            </div>
          </article>`
        ).join('')}
      </div>
    </section>

    <section class="section-block">
      <div class="cards-grid two-col">
        <article class="card">
          <div class="section-head">
            <div>
              <h2 class="section-title">💵 ${escapeHtml(ui().cashTrackerTitle)}</h2>
              <p class="section-sub">${escapeHtml(ui().cashTrackerSub)}</p>
            </div>
            <span class="cash-progress-pill" id="cash-progress-pill">${escapeHtml(ui().cashPaidCount)}: ${paidCount}/3 (VND ${paidVnd} / ${totalVnd})</span>
          </div>
          <div class="cash-list">
            ${CASH_INSTALLMENTS.map((inst, i) => {
              const checked = state.cashPaid[i];
              return `
                <label class="cash-item ${checked ? 'is-paid' : ''}">
                  <input type="checkbox" data-cash-index="${i}" ${checked ? 'checked' : ''} />
                  <div class="cash-item-body">
                    <div class="cash-item-head">
                      <span class="cash-item-title">${escapeHtml(t(inst.title))}</span>
                      <span class="cash-amount">${escapeHtml(inst.amount)}</span>
                    </div>
                    <div class="cash-note">${escapeHtml(t(inst.dayTag))} · ${escapeHtml(t(inst.note))}</div>
                  </div>
                </label>`;
            }).join('')}
          </div>
        </article>

        <article class="card">
          <h2 class="section-title">💱 ${escapeHtml(ui().converterTitle)}</h2>
          <p class="section-sub">${escapeHtml(ui().converterSub)}</p>
          <div class="rate-row">
            <label for="rate-input">${escapeHtml(ui().rateLabel)}</label>
            <input id="rate-input" class="rate-input" type="number" min="100" step="any" value="${state.rate}" />
            <span>VND</span>
            <button type="button" class="btn btn-outline" id="reset-rate-btn">${escapeHtml(ui().resetRate)}</button>
          </div>
          <div class="converter-grid">
            <div class="conv-field">
              <label for="vnd-input">${escapeHtml(ui().vndLabel)}</label>
              <input id="vnd-input" type="number" min="0" step="10000" value="${Math.round(state.vndValue)}" />
            </div>
            <div class="conv-field">
              <label for="myr-input">${escapeHtml(ui().myrLabel)}</label>
              <input id="myr-input" type="number" min="0" step="0.5" value="${myrVal.toFixed(2)}" />
            </div>
          </div>
          <div class="preset-row">
            <span class="preset-label">${escapeHtml(ui().presetsLabel)}</span>
            ${[100000, 180000, 500000, 1000000, 1100000]
              .map(
                (amt) =>
                  `<button type="button" class="preset-btn" data-vnd-preset="${amt}">${
                    amt === 1000000 ? '1,000,000' : amt === 1100000 ? '1,100,000' : `${amt / 1000}k`
                  } VND</button>`
              )
              .join('')}
          </div>
        </article>
      </div>
    </section>

    ${renderOfflineCard()}

    ${renderCarouselSection(state.activeGalleryId, true)}
  `;
}

function renderOfflineCard() {
  const pillClass = !state.isOnline
    ? 'is-offline'
    : state.offlineReady
      ? 'is-ready'
      : 'is-caching';
  const pillText = !state.isOnline
    ? ui().offlineStatusOffline
    : state.offlineReady
      ? ui().offlineStatusReady
      : ui().offlineStatusCaching;

  return `
    <section class="section-block">
      <article class="card offline-card">
        <div class="section-head">
          <h2 class="section-title">${escapeHtml(ui().offlineCardTitle)}</h2>
          <span class="offline-status-pill ${pillClass}" id="offline-status-pill">${escapeHtml(pillText)}</span>
        </div>
        <div class="offline-tips">
          <div>📱 ${escapeHtml(ui().offlineIosTip)}</div>
          <div>🤖 ${escapeHtml(ui().offlineAndroidTip)}</div>
        </div>
        <p class="offline-note">${escapeHtml(ui().offlineNoteMaps)}</p>
        <div class="card-actions" style="margin-top: 10px;">
          <button type="button" class="btn btn-maps" id="pwa-install-btn" data-pwa-install ${deferredInstallPrompt ? '' : 'hidden'}>${escapeHtml(ui().offlineInstallBtn)}</button>
        </div>
      </article>
    </section>
  `;
}

function renderParkMap() {
  const zoomPct = Math.round(state.mapZoom * 100);
  const fullCaption = ui().parkMapTitle;
  return `
    <div class="day-banner">
      <span class="day-banner-date">🗺️ ${escapeHtml(ui().tabs.parkmap.full)}</span>
      <h1>${escapeHtml(ui().parkMapTitle)}</h1>
      <p>${escapeHtml(ui().parkMapSub)}</p>
      <div class="day-banner-cta">
        <button type="button" class="btn btn-menu" data-tab="day3">${escapeHtml(ui().parkMapBackDay3)}</button>
      </div>
    </div>

    <section class="section-block card">
      <div class="park-map-toolbar">
        <button type="button" class="btn btn-outline" data-map-zoom="out">${escapeHtml(ui().parkMapZoomOut)}</button>
        <span class="park-map-zoom-val" id="park-map-zoom-val">${zoomPct}%</span>
        <button type="button" class="btn btn-outline" data-map-zoom="in">${escapeHtml(ui().parkMapZoomIn)}</button>
        <button type="button" class="btn btn-copy" data-map-zoom="reset">${escapeHtml(ui().parkMapZoomReset)}</button>
        <button type="button" class="btn btn-maps" data-lightbox-single-src="./assets/vinwonders-park-map.jpg" data-lightbox-single-cap="${escapeHtml(fullCaption)}">${escapeHtml(ui().parkMapFullscreen)}</button>
      </div>
      <div class="park-map-viewport" id="park-map-viewport">
        <img id="park-map-img" class="park-map-img" src="./assets/vinwonders-park-map.jpg" alt="${escapeHtml(fullCaption)}" style="width: ${zoomPct}%" />
      </div>
      <p class="park-map-hint">${escapeHtml(ui().parkMapDragHint)}</p>
    </section>

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">${escapeHtml(ui().parkMapRouteTitle)}</h2>
      </div>
      <div class="zone-grid">
        ${VINWONDERS_MAP_ZONES.map(
          (z) => `
          <article class="card zone-card">
            <div class="zone-head">
              <h3>${escapeHtml(t(z.title))}</h3>
              <span class="zone-time">${escapeHtml(z.time)}</span>
            </div>
            <div class="zone-pins">
              ${z.pins.map((p) => `<span class="zone-pin-pill">${escapeHtml(p)}</span>`).join('')}
            </div>
            <p class="zone-note">${escapeHtml(t(z.note))}</p>
          </article>`
        ).join('')}
      </div>
      <div class="card-actions" style="margin-top: 14px;">
        <a class="btn btn-maps" href="https://www.google.com/maps/search/?api=1&query=VinWonders+Phu+Quoc" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(ui().openMaps)} · VinWonders Phú Quốc</a>
        <button type="button" class="btn btn-menu" data-tab="day3">${escapeHtml(ui().parkMapBackDay3)}</button>
      </div>
    </section>
  `;
}

function renderVinCheatSheet() {
  return `
    <section class="cheat-card">
      <div class="section-head">
        <h2 class="section-title">🎢 ${escapeHtml(ui().vinCheatTitle)}</h2>
      </div>
      <div class="cheat-grid">
        ${VINWONDERS_RULES.map(
          (rule) => `
          <div class="cheat-rule">
            <h3>${rule.icon} ${escapeHtml(t(rule.title))}</h3>
            <ul>
              ${rule.bullets[state.lang].map((b) => `<li>${renderBold(b)}</li>`).join('')}
            </ul>
          </div>`
        ).join('')}
      </div>
    </section>
  `;
}

function renderMapButtons(links) {
  if (!Array.isArray(links) || !links.length) return '';
  return links
    .map(
      (l) =>
        `<a class="btn btn-maps" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(ui().openMaps)} · ${escapeHtml(l.place)}</a>`
    )
    .join('');
}

function renderMetaPills(location, restriction) {
  if (!location && !restriction) return '';
  const locHtml = location
    ? `<span class="tl-meta-pill tl-location">📍 ${escapeHtml(t(location))}</span>`
    : '';
  const resHtml = restriction
    ? `<span class="tl-meta-pill tl-restriction">📏 ${escapeHtml(t(restriction))}</span>`
    : '';
  return `<div class="tl-meta-row">${locHtml}${resHtml}</div>`;
}

function renderPhotoThumb(photoSrc, caption, extraClass = 'tl-photo-wrap') {
  if (!photoSrc) return '';
  const capStr = t(caption);
  return `
    <div class="${extraClass}" data-lightbox-single-src="${escapeHtml(photoSrc)}" data-lightbox-single-cap="${escapeHtml(capStr)}" role="button" tabindex="0" aria-label="${escapeHtml(capStr)}">
      <img src="${escapeHtml(photoSrc)}" alt="${escapeHtml(capStr)}" loading="lazy" />
      <span class="photo-zoom-badge">🔍</span>
    </div>`;
}

function renderDay(dayId) {
  const day = DAYS.find((d) => d.id === dayId);
  if (!day) return '';

  const timelineHtml = day.items
    .map((item) => {
      const alertHtml = item.alert
        ? `<span class="alert-badge alert-${escapeHtml(item.alert.type)}">${escapeHtml(t(item.alert))}</span>`
        : '';

      if (item.split) {
        const leftLinks =
          item.split.leftMaps ||
          (item.mapsUrl ? [{ place: item.place, url: item.mapsUrl }] : []);
        const rightLinks =
          item.split.rightMaps ||
          (item.mapsUrl ? [{ place: item.place, url: item.mapsUrl }] : []);
        const splitTopPhoto = renderPhotoThumb(item.photo, item.split.heading, 'tl-photo-wrap split-top-photo');
        const splitTopMenu = item.menuId
          ? `<div class="card-actions split-top-actions">${renderMenuButton(item.menuId)}</div>`
          : '';

        return `
          <article class="tl-item has-split">
            <div class="tl-header">
              <span class="tl-time">${escapeHtml(item.time)}</span>
              <span class="alert-badge alert-warn">${escapeHtml(t(item.split.badge))}</span>
            </div>
            <h3 class="tl-title">${escapeHtml(t(item.split.heading))}</h3>
            ${splitTopPhoto}
            ${splitTopMenu}
            <div class="split-grid">
              <div class="split-box group-left">
                ${renderPhotoThumb(item.split.leftPhoto, item.split.leftTitle, 'split-photo-wrap')}
                <div class="split-box-title">${escapeHtml(t(item.split.leftTitle))}</div>
                ${renderMetaPills(item.split.leftLocation, item.split.leftRestriction)}
                <div class="split-box-body">${escapeHtml(t(item.split.leftBody))}</div>
                <div class="split-maps">${renderMapButtons(leftLinks)}</div>
              </div>
              <div class="split-box group-right">
                ${renderPhotoThumb(item.split.rightPhoto, item.split.rightTitle, 'split-photo-wrap')}
                <div class="split-box-title">${escapeHtml(t(item.split.rightTitle))}</div>
                ${renderMetaPills(item.split.rightLocation, item.split.rightRestriction)}
                <div class="split-box-body">${escapeHtml(t(item.split.rightBody))}</div>
                <div class="split-maps">${renderMapButtons(rightLinks)}</div>
              </div>
            </div>
          </article>
        `;
      }

      const links =
        item.mapsLinks ||
        (item.mapsUrl ? [{ place: item.place, url: item.mapsUrl }] : []);
      const photoHtml = renderPhotoThumb(item.photo, item.title);
      const metaHtml = renderMetaPills(item.location, item.restriction);

      return `
        <article class="tl-item ${item.photo ? 'has-photo' : ''}">
          <div class="tl-header">
            <span class="tl-time">${escapeHtml(item.time)}</span>
            ${alertHtml}
          </div>
          <div class="${item.photo ? 'tl-card-main' : ''}">
            ${photoHtml}
            <div class="tl-card-content">
              <h3 class="tl-title">${escapeHtml(t(item.title))}</h3>
              ${metaHtml}
              <p class="tl-detail">${escapeHtml(t(item.detail))}</p>
              <div class="card-actions">
                ${renderMenuButton(item.menuId)}
                ${renderMapButtons(links)}
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  return `
    <div class="day-banner">
      <span class="day-banner-date">${escapeHtml(t(day.dateShort))}</span>
      <h1>${escapeHtml(t(day.title))}</h1>
      <p>${escapeHtml(t(day.subtitle))}</p>
      ${
        day.id === 'day3'
          ? `<div class="day-banner-cta"><button type="button" class="btn btn-menu" data-tab="parkmap">${escapeHtml(ui().day3OpenParkMap)}</button></div>`
          : ''
      }
    </div>

    ${renderCarouselSection(day.galleryId, false)}
    ${day.hasVinCheatSheet ? renderVinCheatSheet() : ''}

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">🗓️ ${escapeHtml(t(day.dateShort))} · ${escapeHtml(ui().dayTimelineSuffix)}</h2>
      </div>
      <div class="timeline">
        ${timelineHtml}
      </div>
    </section>
  `;
}

function renderFoodAndInfo() {
  return `
    ${renderCarouselSection('food', false)}

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">🍽️ ${escapeHtml(ui().diningTitle)}</h2>
      </div>
      <div class="rest-grid">
        ${RESTAURANTS.map(
          (r, idx) => `
          <article class="rest-card">
            <div class="rest-img-wrap" data-lightbox-gallery="food" data-lightbox-index="${idx}" role="button" tabindex="0" aria-label="${escapeHtml(r.name)}">
              <img src="${escapeHtml(r.image)}" alt="${escapeHtml(r.name)}" loading="lazy" />
            </div>
            <div class="rest-body">
              <div class="rest-badges">
                <span class="badge-meal">${escapeHtml(t(r.dayBadge))}</span>
                <span class="badge-price">${escapeHtml(r.priceRange)}</span>
              </div>
              <h3 class="rest-title">${escapeHtml(state.lang === 'zh' ? r.cnName : r.name)}</h3>
              <div class="rest-area">📍 ${escapeHtml(t(r.area))}</div>
              <p class="rest-notes">${renderBold(t(r.highlights))}</p>
              <div class="card-actions">
                ${renderMenuButton(r.id)}
                <a class="btn btn-maps" href="${escapeHtml(r.mapsUrl)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(ui().openMaps)}</a>
              </div>
            </div>
          </article>`
        ).join('')}
      </div>
    </section>

    ${renderVinCheatSheet()}

    <section class="section-block">
      <div class="section-head">
        <h2 class="section-title">🏨 ${escapeHtml(ui().practicalSpotsTitle)}</h2>
      </div>
      <div class="rest-grid">
        ${PRACTICAL_SPOTS.map(
          (spot, idx) => `
          <article class="rest-card">
            <div class="rest-img-wrap" data-lightbox-gallery="practical" data-lightbox-index="${idx}" role="button" tabindex="0" aria-label="${escapeHtml(t(spot.name))}">
              <img src="${escapeHtml(spot.image)}" alt="${escapeHtml(t(spot.name))}" loading="lazy" />
            </div>
            <div class="rest-body">
              <h3 class="rest-title">${escapeHtml(t(spot.name))}</h3>
              <p class="rest-notes">${escapeHtml(t(spot.detail))}</p>
              <div class="card-actions">
                <a class="btn btn-maps" href="${escapeHtml(spot.mapsUrl)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(ui().openMaps)}</a>
              </div>
            </div>
          </article>`
        ).join('')}
      </div>
    </section>

    ${renderCarouselSection('practical', false)}
  `;
}

function renderChecklist() {
  const allItems = CHECKLIST_GROUPS.flatMap((g) => g.items);
  const doneCount = allItems.filter((item) => Boolean(state.checklist[item.id])).length;
  const pct = allItems.length ? Math.round((doneCount / allItems.length) * 100) : 0;

  return `
    <section class="section-block card">
      <div class="section-head">
        <div>
          <h1 class="section-title">✅ ${escapeHtml(ui().checklistTitle)}</h1>
          <p class="section-sub">${escapeHtml(ui().checklistSub)}</p>
        </div>
        <button type="button" class="btn btn-danger-outline" id="reset-checklist-btn">
          ${escapeHtml(state.confirmReset ? ui().confirmResetChecklist : ui().resetChecklist)}
        </button>
      </div>
      <div>
        <strong id="checklist-progress-text">${escapeHtml(ui().checklistProgress)}: ${doneCount} / ${allItems.length} (${pct}%)</strong>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" id="checklist-progress-bar" style="width: ${pct}%"></div>
        </div>
      </div>
    </section>

    ${CHECKLIST_GROUPS.map(
      (grp) => `
      <section class="card check-group">
        <h2 class="section-title">${grp.icon} ${escapeHtml(t(grp.title))}</h2>
        <div class="check-list">
          ${grp.items
            .map((item) => {
              const checked = Boolean(state.checklist[item.id]);
              return `
                <label class="check-item ${checked ? 'is-done' : ''}">
                  <input type="checkbox" data-check-id="${escapeHtml(item.id)}" ${checked ? 'checked' : ''} />
                  <span class="check-text">${escapeHtml(t(item))}</span>
                </label>`;
            })
            .join('')}
        </div>
      </section>`
    ).join('')}
  `;
}

function renderPdfBar() {
  return `
    <div class="print-doc-header" aria-hidden="true">
      <div class="print-doc-title">${escapeHtml(ui().brandTitle)}</div>
      <div class="print-doc-sub">${escapeHtml(ui().pdfPrintSub)}</div>
    </div>
    <div class="pdf-action-bar">
      <button type="button" class="pdf-btn btn-pdf-page" data-pdf-mode="page">${escapeHtml(ui().pdfPageBtn)}</button>
      <button type="button" class="pdf-btn btn-pdf-all" data-pdf-mode="all">${escapeHtml(ui().pdfAllBtn)}</button>
    </div>
  `;
}

function buildPrintAllHtml() {
  return `
    <div class="print-doc-header">
      <div class="print-doc-title">${escapeHtml(ui().brandTitle)}</div>
      <div class="print-doc-sub">${escapeHtml(ui().pdfPrintSub)}</div>
    </div>
    <section class="print-section">${renderOverview()}</section>
    <section class="print-section print-section-break">${renderDay('day1')}</section>
    <section class="print-section print-section-break">${renderDay('day2')}</section>
    <section class="print-section print-section-break">${renderDay('day3')}</section>
    <section class="print-section print-section-break">${renderDay('day4')}</section>
    <section class="print-section print-section-break">${renderParkMap()}</section>
    <section class="print-section print-section-break">${renderFoodAndInfo()}</section>
    <section class="print-section print-section-break">${renderChecklist()}</section>
  `;
}

let isPreparingPdf = false;

async function exportPdf(mode = 'page') {
  if (isPreparingPdf) return;
  isPreparingPdf = true;

  const printRoot = document.getElementById('print-all-root');
  const prevTitle = document.title;
  let cleanedUp = false;
  let fallbackTimer = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    document.title = prevTitle;
    document.body.classList.remove('is-printing-all');
    if (printRoot) printRoot.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
    isPreparingPdf = false;
  };

  try {
    showToast(ui().pdfPreparing);

    const filenameKey = mode === 'all' ? 'all' : state.tab;
    document.title = ui().pdfFilenames?.[filenameKey] || prevTitle;

    let targetContainer = document.getElementById('app-main');
    if (mode === 'all' && printRoot) {
      printRoot.innerHTML = buildPrintAllHtml();
      document.body.classList.add('is-printing-all');
      updateCountdownDom();
      targetContainer = printRoot;
    }

    const imgs = Array.from(targetContainer?.querySelectorAll('img') || []);
    imgs.forEach((img) => {
      img.loading = 'eager';
    });

    await Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise((resolve) => {
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          });
        })
      ),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    window.addEventListener('afterprint', cleanup);
    window.print();
    fallbackTimer = setTimeout(cleanup, 3000);
  } catch (err) {
    cleanup();
    console.error('PDF export failed:', err);
  }
}

function renderMain() {
  const main = document.getElementById('app-main');
  if (!main) return;

  let contentHtml = '';
  if (state.tab === 'overview') contentHtml = renderOverview();
  else if (state.tab === 'parkmap') contentHtml = renderParkMap();
  else if (state.tab === 'food') contentHtml = renderFoodAndInfo();
  else if (state.tab === 'checklist') contentHtml = renderChecklist();
  else contentHtml = renderDay(state.tab);

  main.innerHTML = `${renderPdfBar()}${contentHtml}`;

  if (state.tab === 'overview') {
    updateCountdownDom();
    bindConverterEvents();
  }

  bindCarouselScrollSync();
}

function updateCountdownDom() {
  const targets = document.querySelectorAll('#countdown-values');
  if (!targets.length) return;

  const departMs = new Date(TRIP_CONFIG.departureIso).getTime();
  const returnEndMs = new Date('2026-12-21T12:00:00+08:00').getTime();
  const now = Date.now();
  const diff = departMs - now;

  let html = '';
  if (now >= returnEndMs) {
    html = `<div class="countdown-msg">${escapeHtml(ui().countdownDone)}</div>`;
  } else if (diff <= 0) {
    html = `<div class="countdown-msg">${escapeHtml(ui().countdownLive)}</div>`;
  } else {
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const u = ui().units;

    html = `
      <div class="countdown-grid">
        <div class="cd-cell"><div class="cd-num">${days}</div><div class="cd-unit">${escapeHtml(u.days)}</div></div>
        <div class="cd-cell"><div class="cd-num">${String(hours).padStart(2, '0')}</div><div class="cd-unit">${escapeHtml(u.hours)}</div></div>
        <div class="cd-cell"><div class="cd-num">${String(mins).padStart(2, '0')}</div><div class="cd-unit">${escapeHtml(u.mins)}</div></div>
        <div class="cd-cell"><div class="cd-num">${String(secs).padStart(2, '0')}</div><div class="cd-unit">${escapeHtml(u.secs)}</div></div>
      </div>
    `;
  }

  targets.forEach((target) => {
    target.innerHTML = html;
  });
}

function bindConverterEvents() {
  const rateInput = document.getElementById('rate-input');
  const vndInput = document.getElementById('vnd-input');
  const myrInput = document.getElementById('myr-input');
  const resetRateBtn = document.getElementById('reset-rate-btn');

  if (!rateInput || !vndInput || !myrInput) return;

  rateInput.addEventListener('input', () => {
    const val = Number(rateInput.value);
    if (Number.isFinite(val) && val > 0) {
      state.rate = val;
      saveJson(STORAGE_KEYS.rate, state.rate);
      myrInput.value = (state.vndValue / state.rate).toFixed(2);
    }
  });

  vndInput.addEventListener('input', () => {
    const val = Number(vndInput.value);
    if (Number.isFinite(val) && val >= 0) {
      state.vndValue = val;
      myrInput.value = (state.vndValue / state.rate).toFixed(2);
    }
  });

  myrInput.addEventListener('input', () => {
    const val = Number(myrInput.value);
    if (Number.isFinite(val) && val >= 0) {
      state.vndValue = Math.round(val * state.rate);
      vndInput.value = String(state.vndValue);
    }
  });

  if (resetRateBtn) {
    resetRateBtn.addEventListener('click', () => {
      state.rate = TRIP_CONFIG.defaultRateVndPerMyr;
      saveJson(STORAGE_KEYS.rate, state.rate);
      rateInput.value = String(state.rate);
      myrInput.value = (state.vndValue / state.rate).toFixed(2);
    });
  }
}

function bindCarouselScrollSync() {
  const tracks = document.querySelectorAll('[data-carousel-track]');
  tracks.forEach((track) => {
    const galleryId = track.getAttribute('data-carousel-track');
    const dotsWrap = document.querySelector(`[data-carousel-dots="${galleryId}"]`);
    if (!dotsWrap) return;

    const updateDots = () => {
      const firstSlide = track.querySelector('.photo-slide');
      if (!firstSlide) return;
      const step = firstSlide.getBoundingClientRect().width + 12;
      if (step <= 0) return;
      const idx = Math.max(0, Math.min(4, Math.round(track.scrollLeft / step)));
      dotsWrap.querySelectorAll('.carousel-dot').forEach((dot, i) => {
        dot.classList.toggle('is-active', i === idx);
      });
    };

    track.addEventListener('scroll', updateDots, { passive: true });
  });
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(ui().copiedToast);
  } catch {
    showToast(ui().copiedToast);
  }
}

function switchTab(tabId) {
  if (!TAB_ORDER.some((t) => t.id === tabId)) return;
  state.tab = tabId;
  state.confirmReset = false;
  if (window.location.hash !== `#${tabId}`) {
    history.replaceState(null, '', `#${tabId}`);
  }
  renderTabs();
  renderMain();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getRestaurantById(restaurantId) {
  if (!restaurantId) return null;
  return RESTAURANTS.find((r) => r.id === restaurantId) || null;
}

function renderMenuButton(restaurantId) {
  const r = getRestaurantById(restaurantId);
  if (!r) return '';
  return `<button type="button" class="btn btn-menu" data-open-menu="${escapeHtml(r.id)}">📖 ${escapeHtml(ui().viewMenu)}</button>`;
}

function formatVndCompact(vnd) {
  return `${Math.round(vnd).toLocaleString('en-US')} ₫`;
}

function formatRmApprox(vnd) {
  const rm = vnd / state.rate;
  return rm < 10 ? rm.toFixed(1).replace(/\.0$/, '') : String(Math.round(rm));
}

function formatMenuPrice(item) {
  if (item.free) {
    return {
      vnd: escapeHtml(ui().menuFreePrice),
      rm: '',
    };
  }
  const unit = item.unit ? ` ${escapeHtml(t(item.unit))}` : '';
  if (Array.isArray(item.vndRange) && item.vndRange.length === 2) {
    const [min, max] = item.vndRange;
    return {
      vnd: `${Math.round(min / 1000)}k–${Math.round(max / 1000)}k ₫${unit}`,
      rm: `≈ RM ${formatRmApprox(min)}–${formatRmApprox(max)}`,
    };
  }
  if (typeof item.vnd === 'number' && Number.isFinite(item.vnd)) {
    return {
      vnd: `${formatVndCompact(item.vnd)}${unit}`,
      rm: `≈ RM ${formatRmApprox(item.vnd)}`,
    };
  }
  return {
    vnd: escapeHtml(ui().menuMarketPrice),
    rm: '',
  };
}

function openMenuModal(restaurantId) {
  const r = getRestaurantById(restaurantId);
  if (!r) return;
  state.menuModal = { open: true, restaurantId: r.id };
  renderMenuModal();
  const body = document.querySelector('#menu-modal-sheet .menu-modal-body');
  if (body) body.scrollTop = 0;
}

function closeMenuModal() {
  state.menuModal = { open: false, restaurantId: null };
  const modal = document.getElementById('menu-modal');
  if (modal) modal.hidden = true;
  if (!state.lightbox.open) {
    document.body.style.overflow = '';
  }
}

function renderMenuModal() {
  const modal = document.getElementById('menu-modal');
  const sheet = document.getElementById('menu-modal-sheet');
  const r = getRestaurantById(state.menuModal.restaurantId);
  if (!modal || !sheet || !r) return;

  const title = state.lang === 'zh' ? r.cnName : r.name;
  const tags = ui().menuTags || {};
  const catsHtml = (r.menuCategories || [])
    .map(
      (cat) => `
      <section class="menu-cat">
        <h3 class="menu-cat-title">${escapeHtml(t(cat.title))}</h3>
        <div class="menu-items-list">
          ${cat.items
            .map((item) => {
              const price = formatMenuPrice(item);
              const tagLabel = item.tag && tags[item.tag] ? tags[item.tag] : '';
              return `
                <div class="menu-item-row">
                  <div class="menu-item-info">
                    <div class="menu-item-name">
                      <span>${escapeHtml(t(item.name))}</span>
                      ${tagLabel ? `<span class="menu-tag tag-${escapeHtml(item.tag)}">${escapeHtml(tagLabel)}</span>` : ''}
                    </div>
                    ${item.vnName ? `<div class="menu-item-vn">${escapeHtml(item.vnName)}</div>` : ''}
                  </div>
                  <div class="menu-item-price">
                    <div class="menu-price-vnd">${price.vnd}</div>
                    ${price.rm ? `<div class="menu-price-rm">${escapeHtml(price.rm)}</div>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `
    )
    .join('');

  sheet.innerHTML = `
    <div class="menu-modal-header">
      <div class="menu-modal-head-text">
        <h2 class="menu-modal-title" id="menu-modal-title">${escapeHtml(title)} · ${escapeHtml(ui().menuModalTitleSuffix)}</h2>
        <div class="menu-modal-sub">${escapeHtml(t(r.dayBadge))} · ${escapeHtml(r.priceRange)}</div>
      </div>
      <button type="button" class="menu-modal-close" id="menu-modal-close" data-close-menu aria-label="${escapeHtml(ui().menuClose)}">✕</button>
    </div>

    <div class="menu-modal-body">
      <div class="menu-hero-row">
        <img class="menu-hero-img" src="${escapeHtml(r.image)}" alt="${escapeHtml(r.name)}" />
        <div class="menu-hero-meta">
          <div class="menu-meta-line">📍 ${escapeHtml(t(r.area))}</div>
          ${r.hours ? `<div class="menu-meta-line">🕒 ${escapeHtml(ui().menuHoursLabel)}: ${escapeHtml(t(r.hours))}</div>` : ''}
        </div>
      </div>

      ${
        r.menuTip
          ? `<div class="menu-tip-box">
              <div class="menu-tip-title">${escapeHtml(ui().menuTipTitle)}</div>
              <p class="menu-tip-text">${escapeHtml(t(r.menuTip))}</p>
            </div>`
          : ''
      }

      ${catsHtml}

      <p class="menu-disclaimer">${escapeHtml(ui().menuDisclaimerPrefix)} ${escapeHtml(String(state.rate))} ${escapeHtml(ui().menuDisclaimerSuffix)}</p>
    </div>

    <div class="menu-modal-footer">
      ${
        r.officialMenuUrl
          ? `<a class="btn btn-menu" href="${escapeHtml(r.officialMenuUrl)}" target="_blank" rel="noopener noreferrer">🌐 ${escapeHtml(ui().menuOfficialLink)}</a>`
          : ''
      }
      <a class="btn btn-maps" href="${escapeHtml(r.mapsUrl)}" target="_blank" rel="noopener noreferrer">📍 ${escapeHtml(ui().menuMapsPhotos)}</a>
      <button type="button" class="btn btn-outline" data-close-menu>${escapeHtml(ui().menuClose)}</button>
    </div>
  `;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function openSingleLightbox(src, caption) {
  state.lightbox = {
    open: true,
    photos: [{ src, caption }],
    index: 0,
  };
  renderLightbox();
}

function openLightbox(galleryId, index) {
  const gallery = GALLERIES.find((g) => g.id === galleryId);
  if (!gallery) return;
  state.lightbox = {
    open: true,
    photos: gallery.photos,
    index: Math.max(0, Math.min(gallery.photos.length - 1, index)),
  };
  renderLightbox();
}

function closeLightbox() {
  state.lightbox.open = false;
  const lb = document.getElementById('lightbox');
  if (lb) lb.hidden = true;
  if (!state.menuModal.open) {
    document.body.style.overflow = '';
  }
}

function stepLightbox(delta) {
  if (!state.lightbox.open || !state.lightbox.photos.length) return;
  const len = state.lightbox.photos.length;
  state.lightbox.index = (state.lightbox.index + delta + len) % len;
  renderLightbox();
}

function renderLightbox() {
  const lb = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-caption');
  const counter = document.getElementById('lightbox-counter');
  if (!lb || !img || !cap || !counter) return;

  const photo = state.lightbox.photos[state.lightbox.index];
  if (!photo) return;
  img.src = photo.src;
  img.alt = t(photo.caption);
  cap.textContent = t(photo.caption);
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');
  const single = state.lightbox.photos.length <= 1;
  if (prevBtn) prevBtn.hidden = single;
  if (nextBtn) nextBtn.hidden = single;
  counter.textContent = `${state.lightbox.index + 1} / ${state.lightbox.photos.length}`;
  lb.hidden = false;
  document.body.style.overflow = 'hidden';
}

function bindGlobalEvents() {
  document.getElementById('lang-zh')?.addEventListener('click', () => {
    state.lang = 'zh';
    saveJson(STORAGE_KEYS.lang, 'zh');
    applyRootPreferences();
    renderTabs();
    renderMain();
    if (state.lightbox.open) renderLightbox();
    if (state.menuModal.open) renderMenuModal();
  });

  document.getElementById('lang-en')?.addEventListener('click', () => {
    state.lang = 'en';
    saveJson(STORAGE_KEYS.lang, 'en');
    applyRootPreferences();
    renderTabs();
    renderMain();
    if (state.lightbox.open) renderLightbox();
    if (state.menuModal.open) renderMenuModal();
  });

  document.getElementById('header-pdf-btn')?.addEventListener('click', () => {
    exportPdf('page');
  });

  document.getElementById('font-toggle')?.addEventListener('click', () => {
    state.fontLg = !state.fontLg;
    localStorage.setItem(STORAGE_KEYS.fontLg, state.fontLg ? '1' : '0');
    applyRootPreferences();
  });

  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, [data-lightbox-gallery], [data-lightbox-single-src], [data-tab]');
    if (!target) return;

    const pdfBtn = e.target.closest('[data-pdf-mode]');
    if (pdfBtn) {
      exportPdf(pdfBtn.getAttribute('data-pdf-mode') || 'page');
      return;
    }

    const menuOpenBtn = e.target.closest('[data-open-menu]');
    if (menuOpenBtn) {
      openMenuModal(menuOpenBtn.getAttribute('data-open-menu'));
      return;
    }

    const menuCloseBtn = e.target.closest('[data-close-menu]');
    if (menuCloseBtn) {
      closeMenuModal();
      return;
    }

    const zoomBtn = e.target.closest('[data-map-zoom]');
    if (zoomBtn) {
      const action = zoomBtn.getAttribute('data-map-zoom');
      if (action === 'in') state.mapZoom = Math.min(3, Math.round((state.mapZoom + 0.5) * 10) / 10);
      else if (action === 'out') state.mapZoom = Math.max(1, Math.round((state.mapZoom - 0.5) * 10) / 10);
      else state.mapZoom = 1;
      const zoomPct = Math.round(state.mapZoom * 100);
      const mapImg = document.getElementById('park-map-img');
      const zoomVal = document.getElementById('park-map-zoom-val');
      if (mapImg) mapImg.style.width = `${zoomPct}%`;
      if (zoomVal) zoomVal.textContent = `${zoomPct}%`;
      return;
    }

    const pwaBtn = e.target.closest('[data-pwa-install]');
    if (pwaBtn && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice
        .then(() => {
          deferredInstallPrompt = null;
          updateOfflineBannerDom();
        })
        .catch(() => {});
      return;
    }

    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      switchTab(tabBtn.getAttribute('data-tab'));
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyText(copyBtn.getAttribute('data-copy') || '');
      return;
    }

    const presetBtn = e.target.closest('[data-vnd-preset]');
    if (presetBtn) {
      const amt = Number(presetBtn.getAttribute('data-vnd-preset'));
      state.vndValue = amt;
      const vndInput = document.getElementById('vnd-input');
      const myrInput = document.getElementById('myr-input');
      if (vndInput) vndInput.value = String(amt);
      if (myrInput) myrInput.value = (amt / state.rate).toFixed(2);
      return;
    }

    const galSwitch = e.target.closest('[data-gallery-switch]');
    if (galSwitch) {
      state.activeGalleryId = galSwitch.getAttribute('data-gallery-switch');
      saveJson(STORAGE_KEYS.gallery, state.activeGalleryId);
      renderMain();
      return;
    }

    const prevBtn = e.target.closest('[data-carousel-prev]');
    const nextBtn = e.target.closest('[data-carousel-next]');
    if (prevBtn || nextBtn) {
      const id = (prevBtn || nextBtn).getAttribute(prevBtn ? 'data-carousel-prev' : 'data-carousel-next');
      const track = document.querySelector(`[data-carousel-track="${id}"]`);
      const firstSlide = track?.querySelector('.photo-slide');
      if (track && firstSlide) {
        const step = firstSlide.getBoundingClientRect().width + 12;
        track.scrollBy({ left: prevBtn ? -step : step, behavior: 'smooth' });
      }
      return;
    }

    const dotBtn = e.target.closest('[data-dot-index]');
    if (dotBtn) {
      const dotsWrap = dotBtn.closest('[data-carousel-dots]');
      const id = dotsWrap?.getAttribute('data-carousel-dots');
      const track = document.querySelector(`[data-carousel-track="${id}"]`);
      const firstSlide = track?.querySelector('.photo-slide');
      const idx = Number(dotBtn.getAttribute('data-dot-index'));
      if (track && firstSlide) {
        const step = firstSlide.getBoundingClientRect().width + 12;
        track.scrollTo({ left: idx * step, behavior: 'smooth' });
      }
      return;
    }

    const lbSingle = e.target.closest('[data-lightbox-single-src]');
    if (lbSingle) {
      openSingleLightbox(
        lbSingle.getAttribute('data-lightbox-single-src') || '',
        lbSingle.getAttribute('data-lightbox-single-cap') || ''
      );
      return;
    }

    const lbTrigger = e.target.closest('[data-lightbox-gallery]');
    if (lbTrigger) {
      openLightbox(
        lbTrigger.getAttribute('data-lightbox-gallery'),
        Number(lbTrigger.getAttribute('data-lightbox-index') || 0)
      );
      return;
    }

    if (e.target.closest('#reset-checklist-btn')) {
      if (!state.confirmReset) {
        state.confirmReset = true;
        renderMain();
      } else {
        state.checklist = {};
        state.confirmReset = false;
        saveJson(STORAGE_KEYS.checklist, state.checklist);
        renderMain();
      }
    }
  });

  document.addEventListener('change', (e) => {
    const cashCb = e.target.closest('[data-cash-index]');
    if (cashCb) {
      const idx = Number(cashCb.getAttribute('data-cash-index'));
      state.cashPaid[idx] = cashCb.checked;
      saveJson(STORAGE_KEYS.cash, state.cashPaid);
      renderMain();
      return;
    }

    const checkCb = e.target.closest('[data-check-id]');
    if (checkCb) {
      const id = checkCb.getAttribute('data-check-id');
      state.checklist[id] = checkCb.checked;
      state.confirmReset = false;
      saveJson(STORAGE_KEYS.checklist, state.checklist);
      renderMain();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (state.menuModal.open && e.key === 'Escape') {
      closeMenuModal();
      return;
    }
    if (!state.lightbox.open) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });

  document.getElementById('menu-modal-backdrop')?.addEventListener('click', closeMenuModal);
  document.getElementById('lightbox-close')?.addEventListener('click', closeLightbox);
  document.getElementById('lightbox-backdrop')?.addEventListener('click', closeLightbox);
  document.getElementById('lightbox-prev')?.addEventListener('click', () => stepLightbox(-1));
  document.getElementById('lightbox-next')?.addEventListener('click', () => stepLightbox(1));

  let touchStartX = 0;
  const stage = document.getElementById('lightbox-stage');
  stage?.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0]?.clientX || 0;
    },
    { passive: true }
  );
  stage?.addEventListener(
    'touchend',
    (e) => {
      const dx = (e.changedTouches[0]?.clientX || 0) - touchStartX;
      if (Math.abs(dx) > 45) stepLightbox(dx > 0 ? -1 : 1);
    },
    { passive: true }
  );

  window.addEventListener('hashchange', () => {
    const hashTab = parseHashTab();
    if (hashTab && hashTab !== state.tab) {
      state.tab = hashTab;
      renderTabs();
      renderMain();
    }
  });
}

function updateOfflineBannerDom() {
  const pill = document.getElementById('offline-status-pill');
  if (pill) {
    pill.classList.remove('is-ready', 'is-offline', 'is-caching');
    if (!state.isOnline) {
      pill.classList.add('is-offline');
      pill.textContent = ui().offlineStatusOffline;
    } else if (state.offlineReady) {
      pill.classList.add('is-ready');
      pill.textContent = ui().offlineStatusReady;
    } else {
      pill.classList.add('is-caching');
      pill.textContent = ui().offlineStatusCaching;
    }
  }
  const installBtn = document.getElementById('pwa-install-btn');
  if (installBtn) {
    installBtn.hidden = !deferredInstallPrompt;
  }
}

function initOfflinePwa() {
  window.addEventListener('online', () => {
    state.isOnline = true;
    updateOfflineBannerDom();
  });
  window.addEventListener('offline', () => {
    state.isOnline = false;
    updateOfflineBannerDom();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateOfflineBannerDom();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        state.offlineReady = true;
        updateOfflineBannerDom();
      })
      .catch(() => {});
  }
}

function init() {
  applyRootPreferences();
  renderTabs();
  renderMain();
  bindGlobalEvents();
  initOfflinePwa();
  countdownTimer = setInterval(updateCountdownDom, 1000);
}

init();
