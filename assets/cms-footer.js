const footer = document.querySelector('footer#contacts');
const contactTray = document.querySelector('.fix-social-links');
if (footer && contactTray && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting;
    contactTray.classList.toggle('is-at-footer', visible);
    if (visible) {
      contactTray.querySelector('.home-contact-toggle')?.setAttribute('aria-expanded', 'false');
    }
  }, { rootMargin: '0px 0px -8px 0px' }).observe(footer);
}
