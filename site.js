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
const cards = [...document.querySelectorAll('.work-card')];
function setFilter(key) {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === key)));
  cards.forEach(card => { card.hidden = key !== 'all' && key !== card.dataset.category; });
}
filters.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
document.querySelectorAll('[data-filter-jump]').forEach(link => {
  link.addEventListener('click', () => setFilter(link.dataset.filterJump));
});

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
