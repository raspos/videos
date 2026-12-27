// Public gallery only. No URL, title, account or video ID is sent to the counter.
(() => {
  'use strict';
  if (location.origin !== 'https://videos.databrew.co.kr' ||
      !/^\/(index\.html)?$/.test(location.pathname) || self !== top) return;
  const endpoint = 'https://analytics.databrew.co.kr/api/public/visits/brewmentary';
  const key = 'brewmentary.tab.v1';
  const day = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const cookie = name => document.cookie.split(';').some(v => v.trim() === name);
  let inFlight = false;
  function denied() {
    return document.visibilityState !== 'visible' || document.prerendering ||
      navigator.webdriver || navigator.globalPrivacyControl ||
      [navigator.doNotTrack, window.doNotTrack].some(v => v === '1' || v === 'yes') ||
      /bot|crawl|spider|preview|headless|lighthouse|pagespeed|synthetic|monitor|facebookexternalhit|phantomjs|slurp|yeti/i.test(navigator.userAgent) ||
      /(?:^|[?&])(?:databrew_debug|databrew_qa|qa|preview|debug|gtm_debug|debug_mode|admin)(?:[=&]|$)/i.test(location.search) ||
      cookie('databrew_analytics_admin=1') || cookie('databrew_analytics_consent=denied') ||
      sessionStorage.getItem('databrew_analytics_debug') === '1';
  }
  async function observe() {
    try {
      if (inFlight || denied()) return;
      const today = day();
      let tab = JSON.parse(sessionStorage.getItem(key));
      if (tab?.date !== today || !/^[a-f0-9-]{36}$/.test(tab.id)) {
        tab = {date: today, id: crypto.randomUUID(), done: false};
        sessionStorage.setItem(key, JSON.stringify(tab));
      }
      if (tab.done) return;
      inFlight = true;
      try {
        const res = await fetch(endpoint, {
          method: 'POST', body: tab.id, headers: {'Content-Type': 'text/plain'},
          credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
          redirect: 'error', keepalive: true
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.day === today && day() === today && Number.isSafeInteger(data.total) &&
            Number.isSafeInteger(data.today) && data.today >= 0 && data.total >= data.today) {
          sessionStorage.setItem(key, JSON.stringify({...tab, done: true}));
        }
      } finally { inFlight = false; }
    } catch {
      // No identifier fallback when browser storage is unavailable. Keep the player usable.
    }
  }
  document.addEventListener('visibilitychange', observe);
  window.addEventListener('pageshow', observe);
  document.addEventListener('DOMContentLoaded', () => {
    const settings = document.querySelector('.db-analytics-settings');
    const end = document.querySelector('footer.end');
    if (settings && end) end.insertBefore(settings, end.lastElementChild);
    observe();
  }, {once: true});
  // A playback is distinct from loading the gallery, changing tabs, or resuming a buffered video.
  const video = document.getElementById('movie');
  const played = new Set();
  video?.addEventListener('playing', () => {
    const client = window.__databrewAnalytics;
    const id = video.dataset.episode;
    if (!client?.status().enabled || !/^(atlas|ranked)-[a-z0-9_-]{1,50}$/.test(id) ||
        played.has(id) || video.paused || !video.currentSrc) return;
    played.add(id);
    client.track('content_view', {content_id: id, feature_id: 'video_play'});
  });
})();
