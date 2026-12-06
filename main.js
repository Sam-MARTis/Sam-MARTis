/* ============================================================
   Samanth Martis — portfolio behaviour
   Vanilla JS. No build step, no dependencies.
   ============================================================= */

(function () {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const getStored = (key) => {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  };
  const setStored = (key, value) => {
    try { localStorage.setItem(key, value); } catch (err) { /* private mode */ }
  };

  let motionPaused = root.dataset.motion === 'paused';
  let lightboxOpen = false;

  const isCompact = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 760;
  const mobileVideoFiles = new Set([
    'attractors.mp4',
    'fractal.mp4',
    'ising.mp4',
    'gravity-cpp.mp4',
    'lattice-boltzmann.mp4',
    'activity-print-video-carving.mp4',
    'activity-print-video-inking-01.mp4',
    'activity-print-video-inking-02.mp4',
    'activity-vr-yggdrasil.mp4'
  ]);

  function optimizedVideoSrc(src) {
    if (!src || !isCompact) return src;
    const file = src.split('/').pop();
    return mobileVideoFiles.has(file) ? 'assets/media/mobile/' + file : src;
  }

  // Point lightboxes at the smaller encodes, and remember the mobile source for
  // ambient videos. The <video> source is swapped in playVideo so the browser
  // never commits to the desktop file during parsing.
  if (isCompact) {
    $$('video[data-ambient]').forEach((video) => {
      const source = $('source', video);
      const src = source && source.getAttribute('src');
      const mobileSrc = optimizedVideoSrc(src);
      if (mobileSrc && mobileSrc !== src) video.dataset.mobileSrc = mobileSrc;
    });
    $$('[data-type="video"][data-src]').forEach((trigger) => {
      const src = trigger.getAttribute('data-src');
      if (src) trigger.setAttribute('data-src', optimizedVideoSrc(src));
    });
  }

  /* ------------------------------------------------------------
     Theme
     ------------------------------------------------------------ */

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) setStored('theme', theme);

    $$('[data-theme-toggle], [data-theme-toggle-text]').forEach((button) => {
      const next = theme === 'dark' ? 'light' : 'dark';
      button.setAttribute('aria-label', 'Switch to ' + next + ' theme');
    });

    const label = $('[data-theme-label]');
    if (label) label.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';

    $$('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', theme === 'dark' ? '#0d1210' : '#f1eee6');
    });

    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  function toggleTheme() {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  }

  $$('[data-theme-toggle], [data-theme-toggle-text]').forEach((button) => {
    button.addEventListener('click', toggleTheme);
  });

  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemTheme = (event) => {
    if (!getStored('theme')) applyTheme(event.matches ? 'dark' : 'light', false);
  };
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', onSystemTheme);
  else if (systemTheme.addListener) systemTheme.addListener(onSystemTheme);

  applyTheme(root.dataset.theme || 'light', false);

  /* ------------------------------------------------------------
     Ambient videos
     ------------------------------------------------------------ */

  const ambientVideos = $$('video[data-ambient]');
  const videoVisible = new WeakMap();

  function playVideo(video) {
    if (!video || motionPaused || document.hidden || lightboxOpen) return;
    const mobileSrc = video.dataset.mobileSrc;
    if (mobileSrc && video.getAttribute('src') !== mobileSrc) {
      video.src = mobileSrc;
      video.load();
    }
    const promise = video.play();
    if (promise && typeof promise.catch === 'function') promise.catch(() => {});
  }

  function pauseAllVideos() {
    ambientVideos.forEach((video) => video.pause());
  }

  function playVisibleVideos() {
    if (motionPaused || document.hidden || lightboxOpen) return;
    ambientVideos.forEach((video) => {
      if (videoVisible.get(video)) playVideo(video);
    });
  }

  if ('IntersectionObserver' in window) {
    const videoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          videoVisible.set(entry.target, entry.isIntersecting);
          if (entry.isIntersecting) playVideo(entry.target);
          else entry.target.pause();
        });
      },
      { threshold: 0.22 }
    );
    ambientVideos.forEach((video) => videoObserver.observe(video));
  } else {
    ambientVideos.forEach((video) => playVideo(video));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseAllVideos();
    else playVisibleVideos();
  });

  /* ------------------------------------------------------------
     Video warm-up
     ------------------------------------------------------------
     Videos ship with preload="none". Only when one comes within
     about a screen of the viewport does it start buffering, so a
     visitor who never scrolls that far never pays for it.
     ------------------------------------------------------------ */

  function warmVideo(video) {
    const mobileSrc = video.dataset.mobileSrc;
    if (mobileSrc && video.getAttribute('src') !== mobileSrc) {
      video.src = mobileSrc;
      video.load();
    }
    video.preload = 'auto';
  }

  const connection = navigator.connection;
  const saveData = !!(connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || '')));

  if ('IntersectionObserver' in window && !saveData) {
    const warmObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          warmVideo(entry.target);
          warmObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '100% 0px' }
    );
    ambientVideos.forEach((video) => warmObserver.observe(video));
  }

  /* ------------------------------------------------------------
     Live demos: load the external iframes only on request
     ------------------------------------------------------------ */

  $$('[data-live-run]').forEach((button) => {
    button.addEventListener('click', () => {
      const frame = button.parentElement && $('iframe[data-src]', button.parentElement);
      if (!frame) return;
      frame.src = frame.dataset.src;
      frame.hidden = false;
      button.remove();
      frame.focus();
    });
  });

  /* ------------------------------------------------------------
     Shader embed
     ------------------------------------------------------------ */

  const shaderFrame = $('iframe[data-shader-frame]');
  let shaderOnScreen = false;
  let shaderReady = false;

  function syncShader() {
    if (!shaderReady || !shaderFrame || !shaderFrame.contentWindow) return;
    shaderFrame.contentWindow.postMessage({
      type: 'shader-visibility',
      visible: shaderOnScreen && !document.hidden && !motionPaused && !lightboxOpen
    }, '*');
  }

  if (shaderFrame) {
    window.addEventListener('message', (event) => {
      if (event.source !== shaderFrame.contentWindow) return;
      if (!event.data || event.data.type !== 'shader-ready') return;
      shaderReady = true;
      syncShader();
    });

    shaderFrame.addEventListener('load', () => {
      shaderReady = true;
      syncShader();
    });

    // Start fetching the shader page (and three.js from the CDN) about
    // 1.5 screens ahead, so it is running by the time it scrolls in.
    // Native loading="lazy" waits too long in some browsers.
    const loadShader = () => {
      if (!shaderFrame.getAttribute('src')) shaderFrame.src = shaderFrame.dataset.src;
    };

    if ('IntersectionObserver' in window) {
      const nearObserver = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        loadShader();
        nearObserver.disconnect();
      }, { rootMargin: '150% 0px' });
      nearObserver.observe(shaderFrame);

      new IntersectionObserver((entries) => {
        shaderOnScreen = entries.some((entry) => entry.isIntersecting);
        syncShader();
      }, { threshold: 0.01 }).observe(shaderFrame);
    } else {
      loadShader();
      shaderOnScreen = true;
      syncShader();
    }

    document.addEventListener('motionchange', syncShader);
    document.addEventListener('visibilitychange', syncShader);
  }

  /* ------------------------------------------------------------
     Motion toggle
     ------------------------------------------------------------ */

  function updateMotionUI() {
    root.dataset.motion = motionPaused ? 'paused' : 'running';
    $$('[data-motion-toggle]').forEach((button) => {
      button.setAttribute('aria-pressed', String(motionPaused));
      const label = $('[data-motion-label]', button);
      if (label) label.textContent = motionPaused ? 'Play motion' : 'Pause motion';
    });
  }

  function setMotion(paused, persist) {
    motionPaused = paused;
    if (persist) setStored('motion', paused ? 'paused' : 'running');
    updateMotionUI();
    if (paused) pauseAllVideos();
    else playVisibleVideos();
    document.dispatchEvent(new CustomEvent('motionchange', { detail: { paused } }));
  }

  $$('[data-motion-toggle]').forEach((button) => {
    button.addEventListener('click', () => setMotion(!motionPaused, true));
  });

  updateMotionUI();

  /* ------------------------------------------------------------
     Header, scroll progress and active nav
     ------------------------------------------------------------ */

  const header = $('[data-header]');
  const navLinks = $$('[data-nav-link]');
  const navSections = navLinks
    .map((link) => {
      const id = link.getAttribute('href');
      return id ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  const progressBar = $('[data-scroll-progress]');
  let scrollQueued = false;
  let sectionTops = [];
  let maxScroll = 1;
  let currentNav = null;
  let scrolledState = null;

  // Layout is read only here (on load, resize and once images settle),
  // never inside the scroll frame, so scrolling never forces a reflow.
  function measure() {
    const y = window.scrollY || window.pageYOffset;
    sectionTops = navSections.map((section) => section.getBoundingClientRect().top + y);
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    onScroll();
  }

  function updateScrollUI() {
    scrollQueued = false;
    const y = window.scrollY || window.pageYOffset;
    const progress = Math.min(1, Math.max(0, y / maxScroll));

    if (progressBar) progressBar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';

    const scrolled = y > 16;
    if (header && scrolled !== scrolledState) {
      scrolledState = scrolled;
      header.classList.toggle('is-scrolled', scrolled);
    }

    const mark = y + window.innerHeight * 0.38;
    let current = '';
    for (let i = 0; i < sectionTops.length; i += 1) {
      if (sectionTops[i] <= mark) current = '#' + navSections[i].id;
    }

    if (current === currentNav) return;
    currentNav = current;
    navLinks.forEach((link) => {
      const active = link.getAttribute('href') === current;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function onScroll() {
    if (!scrollQueued) {
      scrollQueued = true;
      window.requestAnimationFrame(updateScrollUI);
    }
  }

  let measureTimer = 0;
  const scheduleMeasure = () => {
    window.clearTimeout(measureTimer);
    measureTimer = window.setTimeout(measure, 150);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', scheduleMeasure, { passive: true });
  window.addEventListener('load', measure, { once: true });
  if ('ResizeObserver' in window) new ResizeObserver(scheduleMeasure).observe(document.body);
  measure();

  /* ------------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------------ */

  const revealElements = $$('.reveal');

  if ('IntersectionObserver' in window && !prefersReduced.matches) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    revealElements.forEach((element) => revealObserver.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------
     Lightbox
     ------------------------------------------------------------ */

  const dialog = $('#lightbox');
  const lightboxMedia = $('[data-lightbox-media]');
  const lightboxCaption = $('[data-lightbox-caption]');
  let lastTrigger = null;

  function closeLightbox() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else {
      dialog.removeAttribute('open');
      document.body.classList.remove('is-locked');
      lightboxOpen = false;
      if (lightboxMedia) lightboxMedia.innerHTML = '';
      playVisibleVideos();
      if (lastTrigger) lastTrigger.focus();
    }
  }

  function openLightbox(trigger) {
    if (!dialog || !lightboxMedia) return;

    const type = trigger.dataset.type || 'image';
    const src = trigger.dataset.src;
    const caption = trigger.dataset.caption || '';
    if (!src) return;

    lightboxMedia.innerHTML = '';
    lastTrigger = trigger;

    if (type === 'video') {
      const video = document.createElement('video');
      video.src = src;
      video.controls = true;
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('aria-label', caption);
      lightboxMedia.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.src = src;
      img.alt = caption;
      lightboxMedia.appendChild(img);
    }

    if (lightboxCaption) lightboxCaption.textContent = caption;

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }

    lightboxOpen = true;
    document.body.classList.add('is-locked');
    pauseAllVideos();
    syncShader();

    const closeButton = $('[data-lightbox-close]');
    if (closeButton) closeButton.focus();
  }

  $$('[data-lightbox]').forEach((trigger) => {
    trigger.addEventListener('click', () => openLightbox(trigger));
  });

  if (dialog) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeLightbox();
    });

    dialog.addEventListener('close', () => {
      lightboxOpen = false;
      document.body.classList.remove('is-locked');
      if (lightboxMedia) lightboxMedia.innerHTML = '';
      playVisibleVideos();
      syncShader();
      if (lastTrigger) {
        lastTrigger.focus();
        lastTrigger = null;
      }
    });

    const closeButton = $('[data-lightbox-close]');
    if (closeButton) closeButton.addEventListener('click', closeLightbox);
  }

})();
