// Decorative falling snow for the Christmas season. Purely cosmetic:
// CSS-only animation (transform/opacity), no loop, no layout reads.
const SNOW_UNTIL = '2027-01-10';
const GLYPHS = ['❄', '❅', '•'];

const rnd = (min, max) => min + Math.random() * (max - min);

function localIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function initSnow() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (document.documentElement.dataset.snow === 'off') return;
  if (localIsoDate() > SNOW_UNTIL) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.querySelector('.snow')) return;

  const count = window.innerWidth < 600 ? 14 : 24;
  const layer = document.createElement('div');
  layer.className = 'snow';
  layer.setAttribute('aria-hidden', 'true');

  for (let i = 0; i < count; i++) {
    const flake = document.createElement('span');
    const dur = rnd(10, 19);
    flake.className = 'snow-flake';
    flake.textContent = GLYPHS[i % GLYPHS.length];
    flake.style.left = `${rnd(0, 100).toFixed(1)}%`;
    flake.style.fontSize = `${Math.round(rnd(10, 22))}px`;
    flake.style.opacity = rnd(0.28, 0.65).toFixed(2);
    flake.style.animationDuration = `${dur.toFixed(1)}s`;
    flake.style.animationDelay = `-${rnd(0, dur).toFixed(1)}s`;
    flake.style.setProperty('--sway', `${Math.round(rnd(12, 40)) * (i % 2 ? 1 : -1)}px`);
    layer.appendChild(flake);
  }

  document.body.appendChild(layer);
  document.addEventListener('visibilitychange', () => {
    layer.classList.toggle('is-paused', document.hidden);
  });
}
