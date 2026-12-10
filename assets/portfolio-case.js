const dialog = document.querySelector('.case-dialog');

if (dialog && typeof dialog.showModal === 'function') {
  const image = dialog.querySelector('img');
  const title = dialog.querySelector('h2');
  const content = dialog.querySelector('.case-dialog-content');
  const closeButton = dialog.querySelector('.case-close');
  const original = dialog.querySelector('.case-dialog-original');
  const navigation = dialog.querySelector('.case-dialog-nav');
  const count = dialog.querySelector('.case-dialog-count');
  const screens = [
    ...document.querySelectorAll('.case-gallery-grid [data-case-media="gallery"]'),
    ...document.querySelectorAll('[data-mobile-screen]'),
  ];
  let returnFocus;
  let index = -1;

  function show(link) {
    if (link.dataset.caseMedia === 'shortcut') {
      link = screens.find(screen => screen.href === link.href) ?? link;
    }
    index = screens.indexOf(link);
    const caption = link.dataset.mediaTitle || link.closest('figure')?.querySelector('h3')?.textContent || 'Благодарственное письмо';
    const thumbnail = link.querySelector('img');
    title.textContent = caption;
    image.alt = thumbnail?.alt || caption;
    image.src = link.href;
    original.href = link.href;
    navigation.hidden = index < 0 || screens.length < 2;
    count.textContent = index < 0 ? '' : [index + 1, screens.length].map(n => String(n).padStart(2, '0')).join(' / ');
    content.classList.toggle('case-dialog-content--tall', link.classList.contains('case-shot-tall'));
    if (dialog.open) content.scrollTop = 0;
  }

  function move(step) {
    if (index >= 0 && screens.length > 1) {
      show(screens[(index + step + screens.length) % screens.length]);
    }
  }

  document.querySelectorAll('[data-case-media]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      returnFocus = link;
      show(link);
      dialog.showModal();
      content.scrollTop = 0;
      closeButton.focus();
    });
  });

  navigation.addEventListener('click', event => {
    const button = event.target.closest('[data-case-step]');
    if (button) move(Number(button.dataset.caseStep));
  });
  dialog.addEventListener('keydown', event => {
    if (index < 0 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    returnFocus?.focus({ preventScroll: true });
  });
}
