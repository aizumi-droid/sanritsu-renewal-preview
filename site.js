'use strict';

const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#header-nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  nav.classList.toggle('active', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
const desktop = matchMedia('(min-width: 961px)');
desktop.addEventListener('change', event => { if (event.matches) setMenu(false); });

const filters = [...document.querySelectorAll('[data-filter]')];
const workList = document.querySelector('#work-list');
const workCount = document.querySelector('#work-count');
const workPrev = document.querySelector('[data-work-travel="-1"]');
const workNext = document.querySelector('[data-work-travel="1"]');
const cards = [...workList.querySelectorAll('.work-card')];
const singleWork = matchMedia('(max-width: 670px)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const visibleCases = () => cards.filter(card => !card.hidden);
const caseSpan = () => singleWork.matches ? 1 : 2;

function casesInView() {
  const list = visibleCases();
  const step = caseSpan();
  const stride = list[1] ? list[1].getBoundingClientRect().left - list[0].getBoundingClientRect().left : 0;
  const last = Math.max(0, list.length - step);
  const first = stride ? Math.max(0, Math.min(last, Math.round(workList.scrollLeft / stride))) : 0;
  return { list, step, last, first };
}

function syncCaseControls() {
  const { list, step, last, first } = casesInView();
  const end = Math.min(list.length, first + step);
  const range = first + 1 === end ? `${end}` : `${first + 1}〜${end}`;
  const text = list.length ? `${range} / ${list.length}件` : '0件';
  if (workCount.textContent !== text) workCount.textContent = text;
  workPrev.disabled = first <= 0;
  workNext.disabled = first >= last;
}

function travelCases(direction) {
  const { list, step, last, first } = casesInView();
  if (direction < 0 && first <= 0 || direction > 0 && first >= last) return;
  const boundary = direction > 0 ? (Math.floor(first / step) + 1) * step : (Math.ceil(first / step) - 1) * step;
  const next = Math.min(last, Math.max(0, boundary));
  const left = list[next].getBoundingClientRect().left - list[0].getBoundingClientRect().left;
  workList.scrollTo({ left, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
}

function setFilter(key) {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === key)));
  cards.forEach(card => { card.hidden = key !== 'all' && key !== card.dataset.category; });
  workList.dataset.activeFilter = key;
  workList.scrollTo({ left: 0, behavior: 'instant' });
  syncCaseControls();
}

filters.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
document.querySelectorAll('[data-filter-jump]').forEach(link => {
  link.addEventListener('click', () => setFilter(link.dataset.filterJump));
});
workPrev.addEventListener('click', () => travelCases(-1));
workNext.addEventListener('click', () => travelCases(1));
let caseUpdate = 0;
workList.addEventListener('scroll', () => {
  if (caseUpdate) cancelAnimationFrame(caseUpdate);
  caseUpdate = requestAnimationFrame(() => { caseUpdate = 0; syncCaseControls(); });
}, { passive: true });
workList.addEventListener('keydown', event => {
  if (event.target !== workList) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (direction) { event.preventDefault(); travelCases(direction); }
});
singleWork.addEventListener('change', () => setFilter(workList.dataset.activeFilter));
syncCaseControls();

const modal = document.querySelector('#detail-dialog');
const content = document.querySelector('#dialog-content');
const close = modal.querySelector('.dialog-close');
let origin;
function closeDialog(restore = true) {
  if (!modal.open) return;
  if (!restore) origin = undefined;
  modal.close();
}
document.querySelectorAll('[data-dialog]').forEach(button => {
  button.addEventListener('click', () => {
    const template = document.getElementById(button.dataset.dialog);
    if (!template) return;
    origin = button;
    content.replaceChildren(template.content.cloneNode(true));
    modal.showModal();
    close.focus();
  });
});
close.addEventListener('click', () => closeDialog());
modal.addEventListener('click', event => {
  if (event.target === modal) closeDialog();
  if (event.target.closest('[data-close]')) closeDialog(false);
});
modal.addEventListener('close', () => { if (origin && origin.isConnected) origin.focus(); origin = undefined; });

content.addEventListener('submit', event => {
  if (event.target.matches('[data-mock-contact]')) event.preventDefault();
});
content.addEventListener('click', event => {
  const action = event.target.closest('[data-mock-confirm]');
  if (action && action.form.reportValidity()) action.form.querySelector('.r-form-result').hidden = false;
});
content.addEventListener('input', event => {
  const form = event.target.closest('[data-mock-contact]');
  if (form) form.querySelector('.r-form-result').hidden = true;
});
