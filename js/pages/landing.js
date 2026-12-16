import { initAppShell } from '../app.js';
import { icon } from '../components/icons.js';

initAppShell();

document.querySelectorAll('[data-icon]').forEach((el) => {
  const name = el.getAttribute('data-icon');
  if (name) {
    el.innerHTML = icon(name, 22);
  }
});
