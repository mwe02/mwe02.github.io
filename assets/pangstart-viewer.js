(() => {
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="photo-viewer" aria-label="Pangstart photo">
        <img alt="" aria-live="polite">
        <button class="photo-arrow previous" aria-label="Previous photo">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <button class="photo-arrow next" aria-label="Next photo">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>
        </button>
        <div class="photo-info" role="status" aria-atomic="true">
          <span class="photo-credit" lang="nb"></span>
          <span class="photo-counter"></span>
        </div>
        <button class="close" aria-label="Close full-screen photo" autofocus>×</button>
      </dialog>`);
  const viewer = document.getElementById('photo-viewer');
  const photoCredit = viewer.querySelector('.photo-credit');
  const counter = viewer.querySelector('.photo-counter');
  const fullPhoto = viewer.querySelector('img');
  const gallery = document.querySelector('dialog[aria-labelledby="event-title"]');
  const preview = document.getElementById('event-photo');
  const links = [...document.querySelectorAll('main figure a[href]')];
  const items = gallery ? JSON.parse(document.getElementById('pangstart-photos').textContent) : links.map(link => ({
    src: link.href,
    alt: link.querySelector('img').alt,
    credit: link.closest('figure').querySelector('figcaption').textContent.trim()
  }));
  let current = 0;
  for (const photo of [fullPhoto, preview].filter(Boolean)) {
    photo.draggable = false;
  }

  // Warm up adjacent images only after the gallery has been opened.
  function preload(item) {
    if (item.buffer) return;
    item.buffer = new Image();
    item.buffer.src = item.src;
    if (item.buffer.decode) item.buffer.decode().catch(() => {});
  }

  // Reset before the browser moves focus on a click or restores it on close.
  const tabMode = document.documentElement.classList;
  const clearTabMode = () => tabMode.remove('gallery-tab');
  document.addEventListener('pointerdown', clearTabMode, true);
  document.addEventListener('click', clearTabMode, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') tabMode.add('gallery-tab');
    else if (event.key !== 'Shift') clearTabMode();
  }, true);

  function showPhoto(index) {
    current = (index + items.length) % items.length;
    const { src, alt, credit } = items[current];
    const position = (current + 1) + ' / ' + items.length;
    photoCredit.textContent = credit;
    counter.textContent = position;
    fullPhoto.alt = alt;
    fullPhoto.src = src;
    preload(items[(current + 1) % items.length]);
    preload(items[(current + items.length - 1) % items.length]);
    if (gallery) {
      preview.alt = alt;
      preview.src = src;
      document.getElementById('credit').textContent = credit;
      document.getElementById('count').textContent = position;
    }
  }

  function enableSwipe(surface) {
    let start;
    surface.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && !event.target.closest('.photo-arrow, .close')
        ? event.touches[0] : null;
    }, { passive: true });
    surface.addEventListener('touchcancel', () => { start = null; });
    surface.addEventListener('touchend', event => {
      const origin = start;
      start = null;
      if (!origin || event.touches.length || event.changedTouches.length !== 1) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - origin.clientX;
      const dy = end.clientY - origin.clientY;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

      // A swipe must not also trigger a tap on the preview or backdrop.
      if (event.cancelable) event.preventDefault();
      showPhoto(current + (dx < 0 ? 1 : -1));
    }, { passive: false });
  }

  enableSwipe(viewer);
  if (preview) enableSwipe(preview);

  function openFrom(link, dialog, index) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPhoto(index);
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  }

  if (gallery) {
    openFrom(document.querySelector('.open'), gallery, 0);
    gallery.querySelector('.enlarge').onclick = () => viewer.showModal();
    gallery.addEventListener('click', event => {
      if (event.target !== gallery) return;
      const { left, right, top, bottom } = gallery.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < left || x > right || y < top || y > bottom) gallery.close();
    });
  } else {
    links.forEach((link, index) => openFrom(link, viewer, index));
  }

  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });

  for (const dialog of [viewer, gallery].filter(Boolean)) {
    // Cancel the browser's multi-click selection, but keep every click.
    dialog.addEventListener('mousedown', event => {
      if (event.button === 0 && event.detail > 1 && event.target.closest('button, img, .control')) {
        event.preventDefault();
      }
    });
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.querySelector('#next, .photo-arrow.next').onclick = () => showPhoto(current + 1);
    dialog.querySelector('#prev, .photo-arrow.previous').onclick = () => showPhoto(current - 1);
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (event.repeat) return;
        dialog.close();
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowRight' ? 1 : -1));
    });
  }
})();
