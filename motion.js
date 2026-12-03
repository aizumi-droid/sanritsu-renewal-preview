'use strict';

(() => {
  if (!('IntersectionObserver' in window) || !('matchMedia' in window)) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effects = [
    ['rise', '.r-story-copy, .r-section-head, .catalog-booklet, .r-company-photo'],
    ['photo', '.r-service-image img, .r-recruit-visual img, .r-video-visual img'],
    ['wave', '.r-video-wave']
  ];
  const targets = new Map();
  for (const [effect, selectors] of effects) {
    for (const node of document.querySelectorAll(selectors)) targets.set(node, effect);
  }
  const entranceThreshold = .17;
  const onEnter = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < entranceThreshold) continue;
      if (!reducedMotion.matches) entry.target.setAttribute('data-san-motion', targets.get(entry.target));
      onEnter.unobserve(entry.target);
      targets.delete(entry.target);
    }
    if (!targets.size) onEnter.disconnect();
  }, { threshold: entranceThreshold, rootMargin: '0px 0px -20px 0px' });
  for (const node of targets.keys()) onEnter.observe(node);
})();
