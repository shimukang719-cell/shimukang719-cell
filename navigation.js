(() => {
  const links = Array.from(document.querySelectorAll('.topbar nav a'));
  const sections = links.map(link => document.querySelector(link.hash));
  const dots = document.getElementById('pageDots');
  const count = document.getElementById('pageCount');
  const number = n => String(n).padStart(2, '0');

  for (const link of links) {
    const dot = document.createElement('a');
    dot.href = link.hash;
    dot.title = link.textContent;
    dot.setAttribute('aria-label', link.textContent);
    dots.append(dot);
  }

  let current = -1;
  function showPosition() {
    const middle = innerHeight / 2;
    const index = sections.findIndex(section => section.getBoundingClientRect().bottom > middle);
    if (index < 0 || current === index) return;
    current = index;
    links.forEach((link, i) => {
      for (const item of [link, dots.children[i]]) {
        if (i === index) item.setAttribute('aria-current', 'location');
        else item.removeAttribute('aria-current');
      }
    });
    count.textContent = number(index + 1) + ' / ' + number(links.length);
  }

  // Native links and scrolling also work if scripts are disabled.
  showPosition();
  window.addEventListener('scroll', showPosition, {passive: true});
  window.addEventListener('resize', showPosition);
  document.addEventListener('scrollend', () => {
    const hash = links[current]?.hash;
    if (hash && hash !== location.hash && (current > 0 || location.hash)) {
      history.replaceState(null, '', hash);
    }
  });

  // Leave the user in control of scrolling within longer chapters.
  function adjacentSection(step) {
    if (current < 0) return;
    const bounds = sections[current].getBoundingClientRect();
    if (step > 0 ? bounds.bottom > innerHeight + 2 : bounds.top < -2) return;
    return sections[current + step];
  }

  // One wheel gesture turns one page, even on a trackpad with momentum.
  let lastWheel = 0;
  let distance = 0;
  let turned = false;
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (now - lastWheel > 220) {
      turned = false;
      distance = 0;
    }
    lastWheel = now;
    if (turned) {
      event.preventDefault();
      return;
    }
    const step = Math.sign(event.deltaY);
    const next = adjacentSection(step);
    if (!next) return;
    event.preventDefault();
    distance += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(distance) >= 25) {
      next.scrollIntoView({block: step > 0 ? 'start' : 'end'});
      turned = true;
    }
  }, {passive: false});

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (event.target.closest('input, textarea, select, button, [contenteditable]')) return;
    const step = {ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1, ' ': event.shiftKey ? -1 : 1}[event.key];
    if (!step) return;
    const next = adjacentSection(step);
    if (next) {
      event.preventDefault();
      if (!event.repeat) next.scrollIntoView();
    }
  });
})();
