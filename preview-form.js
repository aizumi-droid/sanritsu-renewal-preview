'use strict';

const form = document.querySelector('[data-mock-contact]');
const confirmation = form.querySelector('[data-mock-confirm]');
const message = form.querySelector('.r-form-result');
form.addEventListener('submit', event => event.preventDefault());
confirmation.addEventListener('click', () => {
  if (form.reportValidity()) message.hidden = false;
});
form.addEventListener('input', () => { message.hidden = true; });
