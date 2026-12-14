(() => {
  'use strict';
  // These events measure site interactions. A contact click is not a conversation
  // or booking; those outcomes must come from the CRM with a verified match.
  const counter = 110040914;
  // Standalone profiles do not use the site's base layout and its inline counter.
  if (document.currentScript?.hasAttribute('data-init-metrika') &&
      !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !window.ym) {
    const ym = window.ym = function () { (ym.a = ym.a || []).push(arguments); };
    ym.l = Date.now();
    ym(counter, 'init', {
      ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer',
      referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    document.head.appendChild(tag);
  }
  const sent = new WeakMap();
  const touchKey = 'lcband.direct.touch.v1';
  const touchLifetime = 30 * 60 * 1000;
  const campaignFields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid'];
  const readPaidTouch = () => {
    const params = new URLSearchParams(location.search);
    const isPaid = /^[\w-]{1,128}$/.test(params.get('yclid') || '')
      || (/^(ya|yandex([_-]?direct)?)$/i.test(params.get('utm_source') || '')
          && /^(cpc|ppc|paidsearch)$/i.test(params.get('utm_medium') || ''));
    if (isPaid) {
      const touch = {landing_path: location.pathname, time: Date.now()};
      for (const key of campaignFields) touch[key] = (params.get(key) || '').slice(0, 256);
      try { sessionStorage.setItem(touchKey, JSON.stringify(touch)); } catch {}
      return touch;
    }
    try {
      if (campaignFields.some(key => params.has(key)) || !document.referrer
          || new URL(document.referrer).origin !== location.origin) {
        sessionStorage.removeItem(touchKey);
        return null;
      }
      const saved = JSON.parse(sessionStorage.getItem(touchKey));
      return saved && Date.now() - saved.time < touchLifetime ? saved : null;
    } catch { return null; }
  };
  const paidTouch = readPaidTouch();
  let clientId = '';
  if (paidTouch && typeof window.ym === 'function') {
    window.ym(counter, 'getClientID', id => { if (/^\d{1,32}$/.test(id)) clientId = String(id); });
  }
  function openPaidContact(event, link, url, channel) {
    if (!paidTouch || Date.now() - paidTouch.time >= touchLifetime || event.defaultPrevented
        || event.altKey || !event.isTrusted || [...url.searchParams.keys()].some(key => key !== 'text')) return;
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/api/ad-attribution/contact.php';
    form.target = (event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) ? '_blank' : link.target || '_self';
    form.rel = 'noopener';
    form.hidden = true;
    const fields = {channel: channel === 'telegram' ? 'tg' : 'wa', landing_path: paidTouch.landing_path,
      language: document.documentElement.lang, draft: url.searchParams.get('text') || '', ym_client_id: clientId};
    for (const key of campaignFields) fields[key] = paidTouch[key];
    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value || '';
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    event.preventDefault();
    setTimeout(() => form.remove(), 0);
  }
  const report = (goal, details = {}) => {
    if (typeof window.ym !== 'function') return;
    window.ym(counter, 'reachGoal', goal, {
      page: location.pathname,
      language: document.documentElement.lang || 'ru',
      ...details,
    });
  };
  function reportLink(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a[href]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    // Михаил, 02.12: у русских страниц свои контакты, у остальных языков — номер в ОАЭ; считаем оба набора.
    const channel = url.hostname === 't.me' && /^\/(LuxuryBand_ru|\+971502776169)\/?$/i.test(url.pathname) ? 'telegram'
      : url.hostname === 'wa.me' && /^\/(971502776169|79167111444)\/?$/.test(url.pathname) ? 'whatsapp' : null;
    if (channel) {
      const section = link.closest('[data-analytics-section]')?.dataset.analyticsSection
        || link.closest('section')?.id
        || (link.closest('header,nav') ? 'navigation' : link.closest('footer') ? 'footer' : 'content');
      report('contact_click', {channel, section});
      openPaidContact(event, link, url, channel);
    } else if (url.protocol === 'tel:' && ['+79167111444','+971502776169'].includes(url.pathname.replace(/[^+0-9]/g, ''))) {
      report('contact_click', {channel:'phone', section:link.closest('section')?.id || 'content'});
    } else if (url.pathname === '/assets/docs/luxury-band-preview-live.zip') {
      report('promo_download', {quality:'preview'});
    } else if (url.pathname.endsWith('/promo-package.php')) {
      report('promo_download', {quality:url.searchParams.get('quality') || 'original'});
    } else if (/\.pdf$/i.test(url.pathname)) {
      report('document_download', {document:url.pathname.split('/').pop()});
    }
  }
  document.addEventListener('click', reportLink);
  document.addEventListener('auxclick', reportLink);
  document.addEventListener('playing', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || video.matches('[data-background-video]') || video.closest('.story-rooms__gallery')) return;
    if (video.muted && video.loop) return;
    const source = video.currentSrc || video.src || video.querySelector('source[src]')?.src;
    if (!source || sent.get(video) === source) return;
    sent.set(video, source);
    report('video_play', {video:new URL(source, location.href).pathname.split('/').pop()});
  }, true);
})();
