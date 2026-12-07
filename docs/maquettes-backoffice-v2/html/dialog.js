/* Fenêtre de dialogue : focus piégé, Échap, retour du focus. Référence pour le code final. */
/* global document -- maquette exécutée dans le navigateur */
(function () {
  var dlg = document.querySelector('[role="dialog"][aria-modal="true"]');
  if (!dlg) return;
  var opener = document.activeElement;
  var sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  var items = function () { return Array.prototype.slice.call(dlg.querySelectorAll(sel)); };
  var first = items()[0];
  if (first) first.focus();
  var main = document.querySelector('main');
  if (main) Array.prototype.forEach.call(main.children, function (el) {
    if (el !== dlg && !el.classList.contains('scrim')) el.setAttribute('inert', '');
  });
  function close() {
    dlg.hidden = true;
    var s = document.querySelector('.scrim'); if (s) s.hidden = true;
    if (main) Array.prototype.forEach.call(main.children, function (el) { el.removeAttribute('inert'); });
    if (opener && opener.focus) opener.focus();
  }
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var l = items(); if (!l.length) return;
    var a = l[0], z = l[l.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  Array.prototype.forEach.call(dlg.querySelectorAll('.ft .btn:not(.pri)'), function (b) { b.addEventListener('click', close); });
})();
