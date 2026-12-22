/*!
 * VidKolo UI — топовий інтерфейс для Lampa
 * Інтегрований вибір джерела, озвучки, сезону, серії та якості
 * Стиль: Netflix / мінімалізм / оптимізовано для ТВ (пульт)
 * Без преміуму, без донату, без телеграм-ботів
 */

(function (window, document) {
  'use strict';

  var Lampa = window.Lampa;
  if (!Lampa) return;

  var PREFIX = 'vidkolo_ui_';
  var NAME = 'VidKolo';
  var API = window.VidKoloPlayerApi;

  // ==================== НАЛАШТУВАННЯ ====================
  var settings = {
    enabled: { id: 'enabled', title: 'Увімкнути VidKolo UI', type: 'trigger', default: true },
    showHomeRow: { id: 'show_home_row', title: 'Показувати рядок на головному', type: 'trigger', default: true },
    showWatchButton: { id: 'show_watch_button', title: 'Кнопка «Дивитись у VidKolo» на картці', type: 'trigger', default: true },
    autoPlay: { id: 'auto_play', title: 'Автовибір першого джерела', type: 'trigger', default: false }
  };

  function getSetting(id) {
    var s = settings[id];
    if (!s) return null;
    var raw = Lampa.Storage.get(PREFIX + s.id, s.default);
    if (s.type === 'trigger') return raw === true || raw === 'true';
    return raw;
  }

  function setSetting(id, value) {
    var s = settings[id];
    if (!s) return;
    Lampa.Storage.set(PREFIX + s.id, value);
  }

  // ==================== ДОПОМІЖНІ ФУНКЦІЇ ====================
  var $ = window.$;

  function el(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  function btn(cls, text, onEnter) {
    var b = el('button', 'selector vk-btn ' + (cls || ''), text);
    b.type = 'button';
    $(b).on('hover:enter', function () { if (onEnter) onEnter(b); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (onEnter) onEnter(b); }
    });
    return b;
  }

  function showNoty(text, ms) {
    if (Lampa.Noty) Lampa.Noty.show(text, ms || 2500);
  }

  function tmdbImage(path, size) {
    if (!path || !Lampa.TMDB || !Lampa.TMDB.image) return '';
    return Lampa.TMDB.image('t/p/' + size + path);
  }

  function cleanTitle(t) {
    return String(t || '').replace(/\s+(онлайн|дивитис[ья]|смотреть)(\s.*)?$/i, '').trim();
  }

  // ==================== СТИЛІ (Netflix-подібні, ТВ-орієнтовані) ====================
  var CSS = '\
<style>\
  .vk-panel {\
    position: fixed;\
    inset: 0;\n    z-index: 9999;\n    background: rgba(10, 10, 10, 0.92);\n    backdrop-filter: blur(12px);\n    display: flex;\n    flex-direction: column;\n    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;\n    color: #fff;\n  }\
  .vk-panel.hidden { display: none !important; }\
  .vk-panel__header {\n    display: flex;\n    align-items: center;\n    padding: 1.2em 2em 1em;\n    border-bottom: 1px solid rgba(255,255,255,.08);\n    flex-shrink: 0;\n  }\
  .vk-panel__close {\n    margin-right: auto;\n    font-size: 1.5em;\n    background: rgba(255,255,255,.1);\n    border: none;\n    color: #fff;\n    border-radius: 50%;\n    width: 44px;\n    height: 44px;\n    cursor: pointer;\n  }\
  .vk-panel__close.focus, .vk-panel__close:focus { outline: 3px solid #e50914; outline-offset: 2px; }\
  .vk-panel__title { font-size: 1.5em; font-weight: 700; letter-spacing: -.02em; }\
  .vk-panel__body {\n    flex: 1;\n    overflow-y: auto;\n    padding: 1.5em 2em 2em;\n    display: grid;\n    grid-template-columns: 330px 1fr;\n    gap: 2em;\n  }\
  @media (max-width: 1280px) {\n    .vk-panel__body { grid-template-columns: 1fr; }\n  }\
  .vk-panel__poster {\n    width: 100%;\n    max-width: 330px;\n    border-radius: 12px;\n    overflow: hidden;\n    box-shadow: 0 20px 40px rgba(0,0,0,.6);\n  }\
  .vk-panel__poster img { width: 100%; height: auto; display: block; }\
  .vk-panel__info { display: flex; flex-direction: column; gap: 1em; }\
  .vk-panel__movie-title { font-size: 1.8em; font-weight: 800; line-height: 1.15; margin: 0; }\
  .vk-panel__movie-meta { display: flex; gap: 1em; flex-wrap: wrap; font-size: .95em; color: rgba(255,255,255,.7); }\
  .vk-panel__movie-year, .vk-panel__movie-genre, .vk-panel__movie-duration { padding: .35em .9em; border-radius: 4px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08); }\
  .vk-panel__movie-desc { color: rgba(255,255,255,.85); line-height: 1.5; font-size: 1em; }\
  .vk-section {\n    margin-top: 1.6em;\n  }\
  .vk-section__label {\n    font-size: 1em;\n    font-weight: 700;\n    color: rgba(255,255,255,.9);\n    margin-bottom: .8em;\n    padding-left: 4px;\n  }\
  .vk-row {\n    display: flex;\n    gap: .9em;\n    overflow-x: auto;\n    scrollbar-width: none;\n    margin-bottom: 1.4em;\n    padding-bottom: .4em;\n  }\
  .vk-row::-webkit-scrollbar { display: none; }\
  .vk-btn {\n    flex: 0 0 auto;\n    min-width: 150px;\n    padding: .85em 1.4em;\n    border: 1px solid rgba(255,255,255,.14);\n    border-radius: 8px;\n    background: rgba(255,255,255,.05);\n    color: #fff;\n    font-size: 1em;\n    font-weight: 600;\n    cursor: pointer;\n    text-align: center;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    transition: all .18s ease;\n  }\
  .vk-btn.focus, .vk-btn:focus, .vk-btn.hover {\n    border-color: #e50914;\n    background: rgba(229, 9, 20, .15);\n    outline: none;\n    transform: translateY(-2px);\n    box-shadow: 0 10px 25px rgba(229, 9, 20, .25);\n  }\
  .vk-btn.active {\n    border-color: #e50914;\n    background: #e50914;\n    color: #fff;\n    box-shadow: 0 0 20px rgba(229, 9, 20, .4);\n  }\
  .vk-btn.disabled {\n    opacity: .4;\n    cursor: default;\n    pointer-events: none;\n  }\
  .vk-play-bar {\n    position: sticky;\n    bottom: 0;\n    background: linear-gradient(to top, #0a0a0a, transparent);\n    padding: 1.4em 2em 2em;\n    border-top: 1px solid rgba(255,255,255,.08);\n    flex-shrink: 0;\n  }\
  .vk-play-btn {\n    width: 70px;\n    height: 70px;\n    border-radius: 50%;\n    background: #e50914;\n    border: none;\n    color: #fff;\n    font-size: 1.4em;\n    font-weight: 900;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    cursor: pointer;\n    box-shadow: 0 20px 40px rgba(229, 9, 20, .45);\n    transition: transform .15s, box-shadow .15s;\n  }\
  .vk-play-btn.focus, .vk-play-btn:focus, .vk-play-btn.hover {\n    transform: scale(1.08);\n    box-shadow: 0 25px 50px rgba(229, 9, 20, .55);\n    outline: none;\n  }\
  .vk-play-text {\n    margin-top: .8em;\n    font-size: 1.1em;\n    font-weight: 700;\n    text-align: center;\n    color: #e50914;\n  }\
  .vk-loading {\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    height: 60vh;\n    color: rgba(255,255,255,.6);\n  }\
  .vk-spinner {\n    width: 44px;\n    height: 44px;\n    border: 3px solid rgba(255,255,255,.15);\n    border-top-color: #e50914;\n    border-radius: 50%;\n    animation: vk-spin 0.8s linear infinite;\n    margin-bottom: 1em;\n  }\
  @keyframes vk-spin { to { transform: rotate(360deg); } }\
  .vk-empty {\n    text-align: center;\n    padding: 4em 2em;\n    color: rgba(255,255,255,.5);\n  }\
  .vk-badge {\n    display: inline-block;\n    padding: .2em .6em;\n    border-radius: 4px;\n    font-size: .8em;\n    font-weight: 700;\n    text-transform: uppercase;\n    letter-spacing: .04em;\n    background: rgba(255,255,255,.08);\n    color: #e50914;\n    border: 1px solid rgba(229, 9, 20, .3);\n    margin-left: .6em;\n  }\
  .vk-source-name { font-weight: 700; color: #fff; }\
  .vk-source-hint { font-size: .85em; color: rgba(255,255,255,.55); }\
  .vk-episode-chip {\n    min-width: 100px;\n  }\
  .vk-qual-chip { min-width: 110px; }\
  .vk-hint {\n    font-size: .85em;\n    color: rgba(255,255,255,.55);\n    margin-top: .4em;\n  }\
  .vk-toast {\n    position: fixed;\n    bottom: 2em;\n    left: 50%;\n    transform: translateX(-50%);\n    background: rgba(10,10,10,.9);\n    color: #fff;\n    padding: .9em 1.6em;\n    border-radius: 8px;\n    border: 1px solid rgba(255,255,255,.14);\n    box-shadow: 0 10px 30px rgba(0,0,0,.6);\n    z-index: 10000;\n    font-size: 1em;\n  }\
  .vk-home-btn {\n    position: relative;\n    min-width: 44px;\n    min-height: 44px;\n  }\
</style>\
';

document.head.insertAdjacentHTML('beforeend', CSS);

// ==================== СТАН ====================
var state = {
  movie: null,
  sources: [],       // [{id, name, host, items: [...]}]
  activeSource: null,
  activeVoice: null,
  activeSeason: null,
  activeEpisode: null,
  activeQuality: null,
  panel: null,
  loading: false
};

// ==================== ПАНЕЛЬ ВИБОРУ ПЛЕЄРА ====================
function buildPanel(movie) {
  state.movie = movie;
  state.activeSource = null;
  state.activeVoice = null;
  state.activeSeason = null;
  state.activeEpisode = null;
  state.activeQuality = null;

  var panel = el('div', 'vk-panel');
  panel.innerHTML = '\
    <div class="vk-panel__header">\
      <button class="vk-panel__close" aria-label="Закрити">✕</button>\
      <div class="vk-panel__title">Виберіть джерело та озвучку</div>\
    </div>\
    <div class="vk-panel__body">\
      <div class="vk-panel__poster">\
        <img src="' + (movie.poster || tmdbImage((window.Lampa.TMDB && window.Lampa.TMDB.image) ? '' : '', '')) + '" alt="poster" onerror="this.src=\'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22450%22><rect width=%22100%25 height=%22100%25 fill=%22%231a1a1a%22/><text x=%2250%25 y=%2250%25 font-size=%2224%22 fill=%22%23666%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22>Постер</text></svg>\'">\
      </div>\
      <div class="vk-panel__info">\
        <h1 class="vk-panel__movie-title">' + cleanTitle(movie.title || movie.name || '') + '</h1>\
        <div class="vk-panel__movie-meta" id="vk-meta"></div>\
        <p class="vk-panel__movie-desc" id="vk-desc">' + (movie.overview || '') + '</p>\
      </div>\
    </div>\
    <div class="vk-play-bar">\
      <div style="display:flex; align-items:center; gap:1.4em;">\
        <button class="vk-play-btn" id="vk-play">▶</button>\
        <div class="vk-play-text" id="vk-play-text">ОBERіть джерело та озвучку</div>\
      </div>\
    </div>\
  ';

  var body = panel.querySelector('.vk-panel__body');
  var meta = panel.querySelector('#vk-meta');
  var desc = panel.querySelector('#vk-desc');

  // Meta
  var metaHtml = '';
  if (movie.year) metaHtml += '<span class="vk-panel__movie-year">' + movie.year + '</span>';
  if (movie.original) metaHtml += '<span class="vk-panel__movie-genre">' + movie.original + '</span>';
  meta.innerHTML = metaHtml;

  // Завантажуємо дані через API плейера
  renderLoading(body);

  if (API && API.page) {
    API.page({
      source: '', // буде вибрано пізніше
      url: movie.url || '',
      title: movie.title || movie.name || '',
      original: movie.original || '',
      year: movie.year || null,
      serial: !!movie.first_air_date || movie.media_type === 'tv' || false
    }, function (result) {
      // result = { url, title, original, year, poster, season, items: [ {group, season, episode, title, url, stream?} ] }
      state.movie = result || state.movie;
      buildSections(body, panel);
    }, function (err) {
      renderError(body, err);
      showNoty('Помилка завантаження джерел: ' + err);
    });
  } else {
    renderError(body, 'API VidKolo не знайдено');
  }

  panel.querySelector('.vk-panel__close').addEventListener('click', closePanel);
  panel.querySelector('#vk-play').addEventListener('click', function () {
    if (state.activeEpisode) playItem(state.activeEpisode);
  });

  document.body.appendChild(panel);
  state.panel = panel;

  // focus на перший елемент
  setTimeout(function () {
    var first = panel.querySelector('.vk-btn:not(.disabled)');
    if (first) focusItem(first);
  }, 100);

  return panel;
}

function renderLoading(container) {
  container.innerHTML = '\
    <div class="vk-loading">\
      <div class="vk-spinner"></div>\
      <div>Завантажуємо джерела...</div>\
    </div>\
  ';
}

function renderError(container, err) {
  container.innerHTML = '\
    <div class="vk-empty">\
      <div style="font-size:2em; margin-bottom:.6em;">⚠</div>\
      <div style="font-weight:700;">Не вдалося завантажити джерела</div>\
      <div style="color:rgba(255,255,255,.6); margin-top:.4em;">' + String(err || '') + '</div>\
    </div>\
  ';
}

function buildSections(container, panel) {
  var movie = state.movie;
  var items = movie.items || [];

  if (!items.length) {
    container.innerHTML = '<div class="vk-empty"><div style="font-size:2em;margin-bottom:.6em;">😔</div><div style="font-weight:700;">Джерел не знайдено</div><div style="color:rgba(255,255,255,.6);margin-top:.4em;">Цього фільму немає на українських сайтах</div></div>';
    return;
  }

  // Групуємо по джерелах (host/source)
  var bySource = new Map();
  items.forEach(function (it) {
    var key = it.source || 'vidkolo';
    if (!bySource.has(key)) bySource.set(key, { name: it.sourceName || key, items: [] });
    bySource.get(key).items.push(it);
  });

  // Групуємо по озвучках (group) у межах джерела
  bySource.forEach(function (src) {
    var byVoice = new Map();
    src.items.forEach(function (it) {
      var vk = it.group || 'Озвучка';
      if (!byVoice.has(vk)) byVoice.set(vk, []);
      byVoice.get(vk).push(it);
    });
    src.voices = byVoice;
  });

  state.sources = Array.from(bySource.values());

  // HTML
  var html = '';

  // Постер + інфо уже є в header/body, оновлюємо опис
  var info = container.querySelector('.vk-panel__info');
  if (info) {
    var titleEl = info.querySelector('.vk-panel__movie-title');
    if (titleEl) titleEl.textContent = cleanTitle(movie.title || movie.name || '');
  }

  // Джерела
  html += '<div class="vk-section">\
    <div class="vk-section__label">Джерело (сайт)</div>\
    <div class="vk-row" id="vk-sources-row"></div>\
  </div>';

  // Озвучки (заповнюється при виборі джерела)
  html += '<div class="vk-section" id="vk-voices-section" style="display:none;">\
    <div class="vk-section__label">Озвучка</div>\
    <div class="vk-row" id="vk-voices-row"></div>\
  </div>';

  // Сезони
  html += '<div class="vk-section" id="vk-seasons-section" style="display:none;">\
    <div class="vk-section__label">Сезон</div>\
    <div class="vk-row" id="vk-seasons-row"></div>\
  </div>';

  // Серії
  html += '<div class="vk-section" id="vk-episodes-section" style="display:none;">\
    <div class="vk-section__label">Серія</div>\
    <div class="vk-row" id="vk-episodes-row"></div>\
  </div>';

  // Якість
  html += '<div class="vk-section" id="vk-quality-section" style="display:none;">\
    <div class="vk-section__label">Якість</div>\
    <div class="vk-row" id="vk-quality-row"></div>\
  </div>';

  container.innerHTML = html;

  var sourcesRow = container.querySelector('#vk-sources-row');
  state.sources.forEach(function (src, si) {
    var b = btn('vk-btn vk-source-btn' + (si === 0 ? ' active' : ''), src.name, function () {
      selectSource(si);
    });
    b.dataset.sourceIndex = si;
    sourcesRow.appendChild(b);
  });

  // Початковий вибір першого джерела
  if (state.sources.length) {
    selectSource(0);
  }

  updatePlayButton();
}

function selectSource(index) {
  state.activeSource = state.sources[index];
  state.activeVoice = null;
  state.activeSeason = null;
  state.activeEpisode = null;
  state.activeQuality = null;

  // Оновлюємо кнопки джерел
  document.querySelectorAll('.vk-source-btn').forEach(function (b, i) {
    if (i === index) {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });

  var voicesSection = document.querySelector('#vk-voices-section');
  var voicesRow = document.querySelector('#vk-voices-row');
  if (!voicesSection) return;

  voicesSection.style.display = 'block';
  voicesRow.innerHTML = '';

  var voices = state.activeSource.voices || new Map();
  var vIdx = 0;
  voices.forEach(function (items, voiceName) {
    var b = btn('vk-btn vk-voice-btn' + (vIdx === 0 ? ' active' : ''), voiceName, function () {
      selectVoice(vIdx, items);
    });
    b.dataset.voiceIndex = vIdx;
    voicesRow.appendChild(b);
    vIdx++;
  });

  if (voices.size) {
    var firstVoice = Array.from(voices.keys())[0];
    var firstItems = voices.get(firstVoice);
    selectVoice(0, firstItems);
  }

  // Приховаємо інші секції
  document.querySelector('#vk-seasons-section').style.display = 'none';
  document.querySelector('#vk-episodes-section').style.display = 'none';
  document.querySelector('#vk-quality-section').style.display = 'none';
  updatePlayButton();
}

function selectVoice(voiceIndex, items) {
  state.activeVoice = { name: null, items: items };
  // Знайдемо назву
  var voices = state.activeSource.voices || new Map();
  var vIdx = 0;
  voices.forEach(function (its, name) {
    if (vIdx === voiceIndex) state.activeVoice.name = name;
    vIdx++;
  });

  document.querySelectorAll('.vk-voice-btn').forEach(function (b, i) {
    if (i === voiceIndex) b.classList.add('active'); else b.classList.remove('active');
  });

  // ЧиSerial чи фільм
  var isSerial = items.some(function (it) { return it.season || it.episode; });

  if (isSerial) {
    // Групуємо по сезонах
    var seasons = new Map();
    items.forEach(function (it) {
      var s = it.season || 1;
      if (!seasons.has(s)) seasons.set(s, []);
      seasons.get(s).push(it);
    });

    document.querySelector('#vk-seasons-section').style.display = 'block';
    var seasonsRow = document.querySelector('#vk-seasons-row');
    seasonsRow.innerHTML = '';
    var sIdx = 0;
    seasons.forEach(function (seasonItems, sn) {
      var b = btn('vk-btn vk-ep-chip vk-season-btn' + (sIdx === 0 ? ' active' : ''), 'Сезон ' + sn, function () {
        selectSeason(sIdx, seasonItems);
      });
      b.dataset.seasonIndex = sIdx;
      seasonsRow.appendChild(b);
      sIdx++;
    });

    if (seasons.size) {
      var firstSn = Array.from(seasons.keys())[0];
      selectSeason(0, seasons.get(firstSn));
    }

    document.querySelector('#vk-episodes-section').style.display = 'none';
    document.querySelector('#vk-quality-section').style.display = 'none';
  } else {
    // Фільм — одне джерело, одне відео
    document.querySelector('#vk-seasons-section').style.display = 'none';
    document.querySelector('#vk-episodes-section').style.display = 'none';
    selectEpisode(0, items);
  }

  updatePlayButton();
}

function selectSeason(seasonIndex, items) {
  state.activeSeason = { index: seasonIndex, items: items };

  document.querySelectorAll('.vk-season-btn').forEach(function (b, i) {
    if (i === seasonIndex) b.classList.add('active'); else b.classList.remove('active');
  });

  document.querySelector('#vk-episodes-section').style.display = 'block';
  var epRow = document.querySelector('#vk-episodes-row');
  epRow.innerHTML = '';
  items.forEach(function (it, i) {
    var b = btn('vk-btn vk-ep-chip' + (i === 0 ? ' active' : ''), it.title || 'Серія ' + (it.episode || ''), function () {
      selectEpisode(i, items);
    });
    b.dataset.episodeIndex = i;
    epRow.appendChild(b);
  });

  if (items.length) selectEpisode(0, items);
  document.querySelector('#vk-quality-section').style.display = 'none';
  updatePlayButton();
}

function selectEpisode(epIndex, items) {
  state.activeEpisode = items[epIndex];
  state.activeQuality = null;

  document.querySelectorAll('.vk-ep-chip').forEach(function (b, i) {
    if (i === epIndex) b.classList.add('active'); else b.classList.remove('active');
  });

  // Якщо є кілька якостей у stream
  var stream = state.activeEpisode.stream;
  var qualitySection = document.querySelector('#vk-quality-section');
  var qRow = document.querySelector('#vk-quality-row');

  if (stream && stream.quality && Object.keys(stream.quality).length > 1) {
    qualitySection.style.display = 'block';
    qRow.innerHTML = '';
    var qIdx = 0;
    Object.keys(stream.quality).forEach(function (qKey) {
      var qName = qKey === 'auto' ? 'Авто' : (qKey + 'p');
      var b = btn('vk-btn vk-qual-chip' + (qIdx === 0 ? ' active' : ''), qName, function () {
        selectQuality(qIdx, qKey);
      });
      b.dataset.qualityIndex = qIdx;
      qRow.appendChild(b);
      qIdx++;
    });
    state.activeQuality = { key: Object.keys(stream.quality)[0], url: stream.quality[Object.keys(stream.quality)[0]] };
  } else {
    qualitySection.style.display = 'none';
    if (stream) state.activeQuality = { key: 'auto', url: stream.url };
  }

  updatePlayButton();
}

function selectQuality(qIdx, qKey) {
  document.querySelectorAll('.vk-qual-chip').forEach(function (b, i) {
    if (i === qIdx) b.classList.add('active'); else b.classList.remove('active');
  });
  var stream = state.activeEpisode.stream;
  if (stream && stream.quality) {
    state.activeQuality = { key: qKey, url: stream.quality[qKey] };
  }
  updatePlayButton();
}

function updatePlayButton() {
  var btn = document.querySelector('#vk-play');
  var text = document.querySelector('#vk-play-text');
  if (!btn || !text) return;

  var canPlay = !!state.activeEpisode && !!state.activeQuality;
  btn.classList.toggle('disabled', !canPlay);
  if (canPlay) {
    var parts = [];
    if (state.activeSource) parts.push(state.activeSource.name);
    if (state.activeVoice && state.activeVoice.name) parts.push(state.activeVoice.name);
    if (state.activeSeason) parts.push('Сезон ' + state.activeSeason.index);
    text.textContent = 'Грати: ' + parts.join(' · ');
  } else {
    text.textContent = 'Оберіть джерело та озвучку';
  }
}

function focusItem(node) {
  if (!node) return;
  document.querySelectorAll('.vk-btn.focus, .vk-btn.hover').forEach(function (n) {
    n.classList.remove('focus', 'hover');
  });
  node.classList.add('focus');
  node.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
}

function closePanel() {
  if (state.panel) {
    state.panel.remove();
    state.panel = null;
  }
  state.activeSource = null;
  state.activeVoice = null;
  state.activeSeason = null;
  state.activeEpisode = null;
  state.activeQuality = null;
}

// ==================== ВІДТВОРЕННЯ ====================
function playItem(item) {
  if (!item || !state.activeQuality) return;
  showNoty('Завантажуємо потік...');

  var url = state.activeQuality.url || item.url;
  var referer = state.movie.url || '';

  // Потрібно знайти sourceId для streamMedia
  // state.activeSource.name — це назва, але streamMedia очікує sourceId
  // Шукаємо по enabled sources
  var sourceId = '';
  if (API && API.enabledSources) {
    var srcs = API.enabledSources();
    var found = srcs.find(function (s) { return s.name === state.activeSource.name; });
    if (found) sourceId = found.id;
  }

  if (!API || !API.stream) {
    showNoty('API потоку не знайдено');
    return;
  }

  API.stream(sourceId, url, referer, function (streamResult) {
    // streamResult = { url, quality, subtitles }
    if (!streamResult || !streamResult.url) {
      showNoty('Не вдалося отримати потік відео');
      return;
    }
    // Відкриваємо входу встроєний плеєр Lampa
    openLampaPlayer(streamResult.url, state.movie);
  }, function (err) {
    showNoty('Помилка потоку: ' + err);
  });
}

function openLampaPlayer(videoUrl, movie) {
  closePanel();
  // Lampa має вбудований плеєр через Lampa.Player або через Activity
  if (Lampa.Player && typeof Lampa.Player.play === 'function') {
    Lampa.Player.play({
      url: videoUrl,
      title: cleanTitle(movie.title || movie.name || ''),
      poster: movie.poster || '',
      type: 'video'
    });
  } else if (Lampa.Activity && typeof Lampa.Activity.push === 'function') {
    Lampa.Activity.push({
      component: 'player',
      url: videoUrl,
      title: cleanTitle(movie.title || movie.name || ''),
      poster: movie.poster || ''
    });
  } else {
    showNoty('Не вдалося відкрити плеєр');
  }
}

// ==================// ІНТЕГРАЦІЯ З КАРТКОЮ ФІЛЬМУ ==================//
function injectWatchButton() {
  if (!getSetting('show_watch_button')) return;

  // Підписуємося на відкриття картки фільму
  Lampa.Listener.follow('full', function (event) {
    if (event.type !== 'complite' && event.type !== 'build') return;
    var view = Lampa.Activity.active();
    if (!view || !view.object || !view.object.movie) return;
    var movie = view.object.movie;

    // Отримуємо кореневий елемент активності (як у kinohub-vision)
    var root = null;
    if (view.activity && typeof view.activity.render === 'function') {
      try { root = view.activity.render(true); if (root && !root.nodeType) root = root[0]; } catch (e) {}
    }
    if (!root && view.root) root = view.root;
    if (!root || root.nodeType !== 1) return;

    // Перевіряємо чи вже додано
    if (root.querySelector('.vk-watch-btn')) return;

    var btn = el('button', 'vk-watch-btn selector', '▶ VidKolo');
    btn.style.cssText = '\
      position: absolute;\
      top: 1em;\
      right: 1em;\
      z-index: 10;\
      padding: .7em 1.4em;\
      border: none;\
      border-radius: 6px;\
      background: #e50914;\
      color: #fff;\
      font-weight: 800;\
      cursor: pointer;\
      box-shadow: 0 8px 20px rgba(229,9,20,.45);\
    ';
    btn.addEventListener('click', function () {
      // Завантажуємо дані через API і показуємо панель
      renderLoadingInCard(btn);
      if (API && API.page) {
        API.page({
          source: '',
          url: movie.url || '',
          title: movie.title || movie.name || '',
          original: movie.original || '',
          year: movie.year || null,
          serial: !!movie.first_air_date || movie.media_type === 'tv' || false
        }, function (result) {
          state.movie = result || movie;
          buildPanel(state.movie);
        }, function (err) {
          showNoty('Помилка: ' + err);
        });
      } else {
        showNoty('VidKolo API не готовий');
      }
    });
    root.appendChild(btn);
  });
}

function renderLoadingInCard(btn) {
  var orig = btn.textContent;
  btn.textContent = '⟳';
  btn.disabled = true;
  setTimeout(function () {
    if (!btn.disabled) return;
    btn.textContent = orig;
    btn.disabled = false;
  }, 3000);
}

// ==================// ГОЛОВНИЙ ЕКРАН (рядок) ==================//
function injectHomeRow() {
  if (!getSetting('show_home_row')) return;
  // Можна додати рядок "Популярне у VidKolo" на головний екран Lampa
  // Залишаємо за бажанням — зараз акцент на плейері
}

// ==================// НАЛАШТУВАННЯ ==================//
function registerSettings() {
  if (!Lampa.SettingsApi) return;
  Lampa.SettingsApi.addComponent({ component: 'vidkolo_ui', name: NAME });
  Object.keys(settings).forEach(function (key) {
    var s = settings[key];
    Lampa.SettingsApi.addParam({
      component: 'vidkolo_ui',
      param: { name: PREFIX + s.id, type: s.type, default: s.default },
      field: { name: s.title, description: 'VidKolo UI' },
      onChange: function () {
        var val = Lampa.Storage.get(PREFIX + s.id, s.default);
        if (s.type === 'trigger') setSetting(key, val === true || val === 'true');
      }
    });
  });
}

// ==================// ІНІЦІАЛІЗАЦІЯ ==================//
function init() {
  if (!API) {
    showNoty('VidKolo Player API не знайдено. Додайте плейер-плагін.');
  }
  registerSettings();
  injectWatchButton();
  injectHomeRow();
}

Lampa.Listener.follow('app', function (e) {
  if (e.type === 'ready') init();
});

})(window, document);