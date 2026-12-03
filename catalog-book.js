'use strict';

(() => {
  const list = document.querySelector('.c-compare-tabs');
  if (!list) return;
  const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (tabs.length !== 2 || panels.some(panel => !panel)) return;

  function select(target, focus = false) {
    tabs.forEach((tab, i) => {
      const active = i === target;
      const wasHidden = panels[i].hidden;
      panels[i].hidden = !active;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && wasHidden) panels[i].dispatchEvent(new Event('catalogshow'));
    });
    if (focus) tabs[target].focus({preventScroll:true});
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
      event.preventDefault();
      select(key === 'Home' ? 0 : key === 'End' ? tabs.length-1 : 1-i, true);
    });
  });
  select(0);
  list.hidden = false;
})();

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
  const paths = subtitles.map((_, n) => '../assets/catalog-book/page-' + (n + 1) + '.webp');
  const get = selector => viewer.querySelector(selector);
  const stage = get('.c-book');
  const pages = [get('.c-page-image-first'), get('.c-page-image-second')];
  const curl = get('.c-curl');
  const front = get('.c-curl-front');
  const fold = get('.c-curl-fold');
  const back = get('.c-curl-back');
  const gloss = get('.c-curl-gloss');
  const slide = get('.c-slide');
  const slideNow = get('.c-slide-current');
  const slideNext = get('.c-slide-incoming');
  const prev = get('[data-c-prev]');
  const next = get('[data-c-next]');
  const cornerPrev = get('.c-corner-prev');
  const cornerNext = get('.c-corner-next');
  const count = get('.c-count');
  const mobile = matchMedia('(max-width:700px), (max-width:950px) and (pointer:coarse)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
  let index = 0;
  let gesture = null;
  let motion = null;
  let frame = 0;

  function image(el, n, decorative = false) {
    if (el.getAttribute('src') !== paths[n]) el.src = paths[n];
    if (!decorative) el.alt = (n + 1) + 'ページ。 ' + subtitles[n];
  }

  function sync() {
    const spread = !mobile.matches;
    if (spread) index = Math.floor(index / 2) * 2;
    image(pages[0], index);
    if (spread) image(pages[1], index + 1);
    pages[1].hidden = !spread;
    count.textContent = (index + 1) + (spread ? '–' + (index + 2) : '') + ' / ' + paths.length + 'ページ';
    const focused = document.activeElement;
    cornerPrev.disabled = prev.disabled = index === 0;
    cornerNext.disabled = next.disabled = index + (spread ? 2 : 1) >= paths.length;
    if ((focused === next && next.disabled) || (focused === cornerNext && cornerNext.disabled)) prev.focus({ preventScroll:true });
    if ((focused === prev && prev.disabled) || (focused === cornerPrev && cornerPrev.disabled)) next.focus({ preventScroll:true });
  }

  function releasePointer(pointer) {
    if (pointer !== undefined && stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
  }

  function finish(commit = false) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (commit && motion) index = motion.to;
    const pointer = gesture?.input === 'pointer' ? gesture.id : undefined;
    gesture = null;
    motion = null;
    stage.classList.remove('is-turning');
    curl.hidden = slide.hidden = true;
    releasePointer(pointer);
    sync();
  }

  function begin(direction, mode) {
    const to = index + direction * (mode === 'curl' ? 2 : 1);
    if (to < 0 || to >= paths.length) return false;
    const {width:w, height:h} = stage.getBoundingClientRect();
    if (!w || !h) return false;
    motion = { direction, to, w, h, mode, settling:false };
    stage.classList.add('is-turning');
    if (mode === 'slide') {
      image(slideNow, index, true);
      image(slideNext, to, true);
      paintSlide(0);
      slide.hidden = false;
    } else {
      const forward = direction === 1;
      motion.q = { x:forward ? w : 0, y:h };
      motion.x = motion.q.x;
      motion.y = h;
      curl.dataset.direction = String(direction);
      if (mode === 'swipe-curl') {
        image(front, index, true);
        image(pages[0], to, true);
      } else {
        image(front, forward ? index + 1 : index, true);
        image(back, forward ? to : to + 1, true);
        image(pages[forward ? 1 : 0], forward ? to + 1 : to, true);
      }
      paintFold(motion.q.x, h);
      curl.hidden = false;
    }
    return true;
  }

  // Split the page into the flat and folded areas at the perpendicular bisector.
  function clipPolygon(poly, signedDistance, keepPositive) {
    if (!poly.length) return poly;
    const result = [];
    let a = poly[poly.length-1];
    let da = signedDistance(a);
    for (const b of poly) {
      const db = signedDistance(b);
      const aInside = keepPositive ? da >= 0 : da <= 0;
      const bInside = keepPositive ? db >= 0 : db <= 0;
      if (aInside !== bInside) {
        const f = da / (da - db);
        result.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
      }
      if (bInside) result.push(b);
      a = b;
      da = db;
    }
    return result;
  }

  function clipValue(points, offset = 0) {
    if (points.length < 3) return 'polygon(0 0,0 0,0 0)';
    return 'polygon(' + points.map(([x,y]) => (x-offset).toFixed(3) + 'px ' + y.toFixed(3) + 'px').join(',') + ')';
  }

  function paintFold(rawX, rawY) {
    const {direction,w,h,q,mode} = motion;
    const single = mode === 'swipe-curl';
    const x0 = !single && direction === 1 ? w / 2 : 0;
    const x1 = x0 + (single ? w : w / 2);
    let x = clamp(rawX, single ? -w : 0, single ? 2*w : w);
    let y = clamp(rawY, 0, h);
    if (!single) {
      // Keep the spread's folded leaf attached at the spine.
      const radius = w / 2;
      const distance = Math.hypot(x - radius, y - h);
      if (distance > radius) {
        x = radius + (x - radius) * radius / distance;
        y = h + (y - h) * radius / distance;
      }
    }
    motion.x = x;
    motion.y = y;
    const dx = q.x-x, dy = q.y-y, length = Math.hypot(dx,dy);
    if (length < .2) {
      front.style.clipPath = 'none';
      fold.style.clipPath = clipValue([]);
      return;
    }
    const nx = dx/length, ny = dy/length;
    const m = ((q.x+x)*nx + (q.y+y)*ny)/2;
    const square = [[x0,0],[x1,0],[x1,h],[x0,h]];
    const side = ([u,v]) => u*nx + v*ny - m;
    const revealed = clipValue(clipPolygon(square, side, true));
    front.style.clipPath = clipValue(clipPolygon(square, side, false), x0);
    fold.style.clipPath = revealed;
    // Reflect the folded part so the reverse face turns with the user's paper corner.
    const xy = -2*nx*ny;
    fold.style.transform = 'matrix(' + [1-2*nx*nx,xy,xy,1-2*ny*ny,2*m*nx,2*m*ny].join(',') + ')';
    const angle = Math.atan2(ny,nx)*180/Math.PI + 90 + 'deg';
    gloss.style.setProperty('--fold-angle', angle);
    if (single) {
      curl.style.setProperty('--turn-reveal', revealed);
      curl.style.setProperty('--turn-angle', angle);
      curl.style.setProperty('--turn-crease', (m - Math.min(0,w*nx) - Math.min(0,h*ny)) + 'px');
    }
  }

  function paintSlide(x) {
    const {w,direction} = motion;
    motion.x = direction === 1 ? clamp(x,-w,0) : clamp(x,0,w);
    slideNow.style.transform = 'translateX(' + motion.x + 'px)';
    slideNext.style.transform = 'translateX(' + (motion.x + direction*w) + 'px)';
  }

  function settle(commit, fromButton = false) {
    if (!motion || motion.settling) return;
    const m = motion;
    if (reduced.matches) { finish(commit); return; }
    m.settling = true;
    m.commit = commit;
    const startX = m.x;
    const endX = m.mode === 'slide'
      ? (commit ? -m.direction*m.w : 0)
      : !commit ? m.q.x : m.mode === 'swipe-curl' ? m.q.x-m.direction*2*m.w : m.w-m.q.x;
    const startY = m.y;
    const duration = m.mode === 'slide' ? (commit ? 265 : 180)
      : m.mode === 'swipe-curl' ? (commit ? 340 : 230)
      : (fromButton ? 670 : commit ? 470 : 260);
    const arc = m.mode === 'curl' && commit ? Math.min(m.h*.14,Math.abs(startX-endX)*.17) : 0;
    const started = performance.now();
    function advance(timestamp) {
      if (motion !== m) return;
      const t = clamp((timestamp-started)/duration,0,1);
      const e = m.mode === 'curl' && fromButton ? (1-Math.cos(t*Math.PI))/2 : 1-(1-t)**3;
      const x = startX+(endX-startX)*e;
      if (m.mode !== 'slide') paintFold(x,startY+(m.h-startY)*e-Math.sin(e*Math.PI)*arc);
      else paintSlide(x);
      if (t < 1) frame = requestAnimationFrame(advance);
      else finish(commit);
    }
    frame = requestAnimationFrame(advance);
  }

  function navigate(direction) {
    if (motion || gesture) return;
    const to = index + direction*(mobile.matches ? 1 : 2);
    if (to < 0 || to >= paths.length) return;
    if (reduced.matches) {
      index = to;
      sync();
    } else if (begin(direction, mobile.matches ? 'slide' : 'curl')) settle(true, true);
  }

  prev.addEventListener('click', () => navigate(-1));
  next.addEventListener('click', () => navigate(1));
  for (const [button,direction] of [[cornerPrev,-1],[cornerNext,1]]) {
    button.addEventListener('click', e => { if (e.detail === 0 || reduced.matches) navigate(direction); });
  }
  stage.addEventListener('keydown', event => {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      navigate(direction);
    }
  });

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || gesture || motion) return;
    const start = { input:'pointer', id:event.pointerId, x:event.clientX, y:event.clientY, ts:performance.now() };
    if (mobile.matches) {
      gesture = { ...start, mode:'swipe-curl' };
      return;
    }
    const corner = event.target.closest('[data-c-corner]');
    if (!corner || corner.disabled || reduced.matches) return;
    const direction = Number(corner.dataset.cCorner);
    if (!begin(direction, 'curl')) return;
    event.preventDefault();
    stage.setPointerCapture(start.id);
    gesture = { ...start, mode:'curl', direction };
    paintFold(motion.q.x-direction*11,motion.q.y-9);
  });

  function moveSwipe(g, dx, dy, capture, ending = false) {
    if (!g.direction) {
      if (Math.max(Math.abs(dx),Math.abs(dy)) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)*1.05) { gesture = null; return; }
      if (Math.abs(dx) <= Math.abs(dy)*1.05) return;
      g.direction = dx < 0 ? 1 : -1;
      if (index+g.direction < 0 || index+g.direction >= paths.length) { gesture = null; return; }
      if (!reduced.matches && !begin(g.direction,'swipe-curl')) { gesture = null; return; }
      if (capture) stage.setPointerCapture(g.id);
    }
    if (motion) {
      // A horizontal swipe lifts the corner. A slight diagonal follows the thumb.
      const inward = ending ? Math.min(14,Math.abs(dx)) : Math.max(0,-dx*g.direction);
      const lift = clamp(inward*.26-dy*.3,0,Math.min(inward*.58,motion.h*.18));
      paintFold(motion.q.x-g.direction*inward*1.8,motion.h-lift);
    }
  }

  function endGesture(input, id, x, y, cancelled = false) {
    const g = gesture;
    if (!g || g.input !== input || g.id !== id) return;
    const dx = x-g.x, dy = y-g.y;
    // Some browsers coalesce a quick flick into start/end with no useful move.
    if (!cancelled && g.mode === 'swipe-curl' && !g.direction && Math.abs(dx) >= 18) {
      moveSwipe(g,dx,dy,false,true);
    }
    gesture = null;
    if (input === 'pointer') releasePointer(g.id);
    if (g.mode === 'curl') {
      const tap = Math.hypot(dx,dy) < 7;
      const inward = -dx*g.direction;
      const enough = inward >= 24 && Math.hypot(inward,dy*.42) >= motion.w*.15;
      settle(!cancelled && (tap || enough),tap && !cancelled);
    } else if (g.direction) {
      const distance = -dx*g.direction;
      const quick = distance >= 18 && distance/Math.max(1,performance.now()-g.ts) > .28;
      const width = motion?.w ?? stage.getBoundingClientRect().width;
      const commit = !cancelled && distance > 0 && Math.abs(dx) > Math.abs(dy)*.82
        && (distance >= Math.min(54,width*.16) || quick);
      if (motion) settle(commit);
      else if (commit) navigate(g.direction);
    }
  }

  stage.addEventListener('pointermove', event => {
    const g = gesture;
    if (!g || g.input !== 'pointer' || g.id !== event.pointerId) return;
    const dx = event.clientX-g.x, dy = event.clientY-g.y;
    if (g.mode === 'curl') paintFold(motion.q.x+dx,motion.q.y+dy);
    else moveSwipe(g,dx,dy,!g.direction);
  });
  const endPointer = (event, cancelled) => endGesture('pointer',event.pointerId,event.clientX,event.clientY,cancelled);
  stage.addEventListener('pointerup', event => endPointer(event,false));
  stage.addEventListener('pointercancel', event => endPointer(event,true));
  stage.addEventListener('lostpointercapture', event => endPointer(event,true));

  // Native touch input is independent of pointer capture, which a mobile
  // browser can cancel as it decides whether to scroll the page.
  const changedTouch = (event, id) => Array.from(event.changedTouches).find(t => t.identifier === id);
  stage.addEventListener('touchstart', event => {
    if (!mobile.matches || motion) return;
    if (event.touches.length !== 1) {
      if (gesture?.input === 'touch') endGesture('touch',gesture.id,gesture.x,gesture.y,true);
      return;
    }
    if (gesture?.input === 'touch' || gesture?.direction) return;
    const t = event.changedTouches[0];
    if (t) gesture = { input:'touch', id:t.identifier, x:t.clientX, y:t.clientY, ts:performance.now(), mode:'swipe-curl' };
  }, {passive:true});
  stage.addEventListener('touchmove', event => {
    const g = gesture;
    if (!g || g.input !== 'touch') return;
    if (event.touches.length !== 1) {
      endGesture('touch',g.id,g.x,g.y,true);
      return;
    }
    const t = changedTouch(event,g.id);
    if (!t) return;
    const dx = t.clientX-g.x, dy = t.clientY-g.y;
    const towardPage = dx < 0 ? index+1 < paths.length : index > 0;
    // Reserve a predominantly horizontal move immediately, before scroll
    // arbitration. Let vertical scrolling and multi-touch stay native.
    if (event.cancelable && (g.direction || (towardPage && Math.abs(dx) >= 3 && Math.abs(dx) > Math.abs(dy)*1.05))) {
      event.preventDefault();
    }
    moveSwipe(g,dx,dy,false);
  }, {passive:false});
  for (const type of ['touchend','touchcancel']) {
    stage.addEventListener(type, event => {
      const g = gesture;
      if (!g || g.input !== 'touch') return;
      const t = changedTouch(event,g.id);
      if (t) endGesture('touch',g.id,t.clientX,t.clientY,type === 'touchcancel');
      else if (type === 'touchcancel' && !event.touches.length) endGesture('touch',g.id,g.x,g.y,true);
    }, {passive:true});
  }
  function watch(media, listener) {
    if (media.addEventListener) media.addEventListener('change',listener);
    else media.addListener(listener);
  }
  function showBook() {
    watch(mobile, () => finish(motion?.commit === true));
    watch(reduced, () => { if (gesture || motion) finish(motion?.commit === true); });
    sync();
    viewer.hidden = false;
    for (const path of paths) {
      const preload = new Image();
      preload.src = path;
    }
  }
  const panel = viewer.closest('[role="tabpanel"]');
  if (panel?.hidden) panel.addEventListener('catalogshow',showBook,{once:true});
  else showBook();
})();
