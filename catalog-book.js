'use strict';

(() => {
  const viewer = document.querySelector('#catalog-viewer');
  if (!viewer) return;
  const subtitles = [
    '表紙。プールとフィットネスの商品カタログ。',
    '目次。プール用品・設備、プールフロア・施工、トレーニング機器・設備、施設づくりのご相談。',
    'プール用品・設備。プール用品、設備・機器、施設運営の備品の紹介例。',
    'プールフロア・施工。用途に合わせたフロアの選定・設置や改修の紹介例。',
    'トレーニング機器・設備。トレーニング機器、スポーツ床、ミラーの紹介例。',
    '施設づくりのご相談。商品選び、設備のお見積り、施工・メンテナンスのご案内。'
  ];
  const paths = subtitles.map((_, index) => `../assets/catalog-book/page-${index + 1}.webp`);
  const stage = viewer.querySelector('.c-book');
  const pages = [viewer.querySelector('.c-page-image-first'), viewer.querySelector('.c-page-image-second')];
  const leaf = viewer.querySelector('.c-leaf');
  const faces = [leaf.querySelector('.c-face-front'), leaf.querySelector('.c-face-back')];
  const prev = viewer.querySelector('[data-c-prev]');
  const next = viewer.querySelector('[data-c-next]');
  const count = viewer.querySelector('.c-count');
  const mobile = matchMedia('(max-width:700px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let pending = null;
  let timer;
  let start;

  function image(img, number, decorative = false) {
    if (img.getAttribute('src') !== paths[number]) img.src = paths[number];
    if (!decorative) img.alt = `${number + 1}ページ。 ${subtitles[number]}`;
  }

  function sync() {
    const spread = !mobile.matches;
    if (spread) index = Math.floor(index / 2) * 2;
    image(pages[0], index);
    if (spread) image(pages[1], index + 1);
    pages[1].hidden = !spread;
    count.textContent = `${index + 1}${spread ? '–' + (index + 2) : ''} / ${paths.length}ページ`;
    const wasFocused = document.activeElement;
    prev.disabled = index === 0;
    next.disabled = index + (spread ? 2 : 1) >= paths.length;
    if (wasFocused === next && next.disabled) prev.focus({preventScroll:true});
    if (wasFocused === prev && prev.disabled) next.focus({preventScroll:true});
  }

  function finish() {
    clearTimeout(timer);
    if (pending !== null) index = pending;
    pending = null;
    leaf.hidden = true;
    leaf.removeAttribute('data-turn');
    sync();
  }

  function turn(direction) {
    if (pending !== null) return;
    const single = mobile.matches;
    const to = index + direction * (single ? 1 : 2);
    if (to < 0 || to >= paths.length) return;
    if (reduced.matches) {
      index = to;
      sync();
      return;
    }
    pending = to;
    const forward = direction > 0;
    image(faces[0], index + (!single && forward ? 1 : 0), true);
    image(faces[1], to + (!single && !forward ? 1 : 0), true);
    // Keep the old spread readable to assistive technology during the turn.
    if (!single) image(pages[forward ? 1 : 0], to + (forward ? 1 : 0), true);
    leaf.hidden = false;
    leaf.dataset.turn = forward ? 'next' : 'prev';
    timer = setTimeout(finish, 730);
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  leaf.addEventListener('animationend', event => { if (event.target === leaf) finish(); });
  stage.addEventListener('keydown', event => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      turn(direction);
    }
  });
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.pointerType === 'touch') start = { id:event.pointerId, x:event.clientX, y:event.clientY };
  });
  stage.addEventListener('pointercancel', () => { start = null; });
  stage.addEventListener('pointerup', event => {
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    start = null;
    if (Math.abs(x) >= 42 && Math.abs(x) > Math.abs(y) * 1.3) turn(x < 0 ? 1 : -1);
  });
  mobile.addEventListener('change', finish);
  reduced.addEventListener('change', () => { if (pending !== null) finish(); });
  sync();
  viewer.hidden = false;
  // The whole six-page sample is small; preload the remaining leaves for smooth demo turns.
  for (const path of paths) {
    const preload = new Image();
    preload.src = path;
  }
})();
