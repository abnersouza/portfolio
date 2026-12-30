(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];

  // Old shared links still work. The path always determines the document language.
  const url = new URL(location.href);
  const lang = url.searchParams.get('lang');
  if (lang === 'pt' || lang === 'en') {
    url.searchParams.delete('lang');
    const path = lang === 'pt' ? '/' : '/en/';
    if (location.pathname !== path) {
      url.pathname = path;
      location.replace(url);
      return;
    }
    history.replaceState(null, '', url);
  }
  const languages = all('.langs a');
  function syncLocation() {
    if (location.hash === '#map') history.replaceState(null, '', location.pathname + location.search);
    for (const link of languages) link.hash = location.hash;
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('#jobs summary')) target.parentElement.open = true;
  }
  syncLocation();
  window.addEventListener('hashchange', syncLocation);

  const time = $('time');
  const clock = new Intl.DateTimeFormat('pt-BR', { timeZone:'America/Sao_Paulo', hour:'2-digit', minute:'2-digit' });
  let timer;
  function tick() {
    clearTimeout(timer);
    if (document.hidden) return;
    time.textContent = clock.format(new Date());
    timer = setTimeout(tick, 60000 - Date.now() % 60000);
  }
  tick();
  document.addEventListener('visibilitychange', tick);

  const menu = $('#menu');
  const nav = $('#nav');
  const bar = $('.bar');
  const narrow = matchMedia('(max-width:850px)');
  function setMenu(open) {
    bar.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? menu.dataset.close : menu.dataset.open);
    if (open) nav.querySelector('a').focus({ preventScroll:true });
  }
  menu.onclick = () => setMenu(!bar.classList.contains('open'));
  nav.onclick = event => {
    const link = event.target.closest('a');
    if (!link || !narrow.matches) return;
    setMenu(false);
    $(link.hash).focus({ preventScroll:true });
  };
  for (const eventName of ['click', 'focusin']) {
    document.addEventListener(eventName, event => {
      if (bar.classList.contains('open') && !event.target.closest('#menu, #nav')) setMenu(false);
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && bar.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  narrow.addEventListener('change', () => setMenu(false));
  menu.hidden = false;
  bar.classList.add('interactive');

  const topics = all('#topics button');
  function showExample(active) {
    for (const button of topics) {
      const selected = active === button;
      button.setAttribute('aria-pressed', String(selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  for (const button of topics) button.onclick = () => showExample(button);
  showExample(topics[0]);
  $('#topics').hidden = false;
  $('#examples').onclick = event => {
    const link = event.target.closest('a');
    if (!link) return;
    $(link.hash).parentElement.open = true;
  };

  const quotes = all('#quotes figure');
  let current = 0;
  function showQuote(step) {
    current = (current + step + quotes.length) % quotes.length;
    quotes.forEach((figure, index) => { figure.hidden = index !== current; });
  }
  if (quotes.length > 1) {
    $('#next').onclick = () => showQuote(1);
    $('#prev').onclick = () => showQuote(-1);
    showQuote(0);
    $('.arrows').hidden = false;
  }

  const copy = $('#copy');
  const status = $('#copy-status');
  const email = $('.email');
  let clear;
  if (navigator.clipboard?.writeText) copy.hidden = false;
  copy.onclick = async () => {
    clearTimeout(clear);
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      status.textContent = copy.dataset.success;
      clear = setTimeout(() => { status.textContent = ''; }, 3500);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = copy.dataset.error;
    }
  };

  const form = $('#contactForm');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const body = `${$('#contactName').value} (${$('#contactEmail').value})\n\n${$('#contactMessage').value}`;
    location.href = email.href + '?' + new URLSearchParams({
      subject: $('#contactSubject').value, body,
    }).toString().replaceAll('+', '%20');
  });
  form.hidden = false;
})();
