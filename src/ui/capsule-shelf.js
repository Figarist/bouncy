import {
  SLEEPERS_COUNT,
  SLEEPERS_SET_ID,
  countFound,
  getSleeperRarity,
  encodeClassCode,
  decodeClassCode,
} from '../game/capsules.js';
import { t } from './i18n.js';
import { escapeHtml } from './popover.js';

function renderSleeperSvg(index, found) {
  const hue = (index * 37) % 360;
  const fill = found ? `hsl(${hue}, 72%, 62%)` : 'var(--surface2)';
  const eye = found ? 'var(--ink)' : 'var(--muted)';
  return `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
    <circle cx="24" cy="26" r="16" fill="${fill}" opacity="${found ? 1 : 0.45}"/>
    <circle cx="15" cy="14" r="5" fill="${fill}" opacity="${found ? 1 : 0.45}"/>
    <circle cx="33" cy="14" r="5" fill="${fill}" opacity="${found ? 1 : 0.45}"/>
    <path d="M17 25 Q20 28 23 25" stroke="${eye}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M25 25 Q28 28 31 25" stroke="${eye}" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

export function openCapsuleShelf({ className, bitmask, onRestoreCode, opener = null }) {
  document.getElementById('capsule-shelf-modal')?.remove();

  const currentMask = (bitmask >>> 0) & 0xffffff;
  const found = countFound(currentMask);
  const code = encodeClassCode(SLEEPERS_SET_ID, currentMask);
  const modal = document.createElement('div');
  modal.id = 'capsule-shelf-modal';
  modal.className = 'capsule-shelf-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `${className} — ${found}/${SLEEPERS_COUNT}`);

  const slots = Array.from({ length: SLEEPERS_COUNT }, (_, i) => {
    const isFound = (currentMask & (1 << i)) !== 0;
    const rarity = getSleeperRarity(i);
    return `<div class="capsule-slot ${isFound ? 'is-found' : 'is-locked'}" data-rarity="${rarity}">
      ${renderSleeperSvg(i, isFound)}
      <span class="capsule-slot-num">#${i + 1}</span>
    </div>`;
  }).join('');

  modal.innerHTML = `
    <div class="capsule-shelf-card">
      <div class="capsule-shelf-header">
        <h2>${escapeHtml(className)} — ${found}/${SLEEPERS_COUNT}</h2>
        <button type="button" class="capsule-shelf-close" id="btn-close-shelf" aria-label="${escapeHtml(t('guideCloseBtn'))}">×</button>
      </div>
      ${found >= SLEEPERS_COUNT ? `<p class="capsule-complete-badge">${escapeHtml(t('capsuleComplete'))}</p>` : ''}
      <div class="capsule-grid">${slots}</div>
      <div class="capsule-code-row">
        <span>${escapeHtml(t('capsuleClassCode'))} <strong>${code}</strong></span>
        <input type="text" id="capsule-restore-input" maxlength="8" placeholder="${escapeHtml(t('capsuleRestorePlaceholder'))}" aria-label="${escapeHtml(t('capsuleRestorePlaceholder'))}" />
        <button type="button" id="btn-restore-code">${escapeHtml(t('capsuleRestoreBtn'))}</button>
        <span id="capsule-restore-error" class="capsule-restore-error" role="alert"></span>
      </div>
      ${found >= SLEEPERS_COUNT ? `
      <div class="capsule-certificate" id="capsule-certificate">
        <h3>${escapeHtml(t('capsuleCertTitle'))}</h3>
        <p>${escapeHtml(className)} · 24/24</p>
        <button type="button" id="btn-print-cert">${escapeHtml(t('capsulePrintBtn'))}</button>
      </div>` : ''}
    </div>
  `;

  const closeModal = () => {
    document.removeEventListener('keydown', onKeyDown);
    modal.remove();
    opener?.focus?.();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  document.addEventListener('keydown', onKeyDown);

  document.body.appendChild(modal);
  const closeBtn = modal.querySelector('#btn-close-shelf');
  closeBtn?.focus?.();
  closeBtn?.addEventListener('click', closeModal);
  modal.querySelector('#btn-print-cert')?.addEventListener('click', () => window.print());
  modal.querySelector('#btn-restore-code')?.addEventListener('click', () => {
    const val = modal.querySelector('#capsule-restore-input')?.value || '';
    const decoded = decodeClassCode(val);
    const errEl = modal.querySelector('#capsule-restore-error');
    if (!decoded || decoded.setId !== SLEEPERS_SET_ID) {
      if (errEl) errEl.textContent = t('capsuleRestoreInvalid');
      return;
    }
    const merged = (currentMask | (decoded.bitmask & 0xffffff)) >>> 0;
    if (onRestoreCode) {
      onRestoreCode(merged);
    }
    closeModal();
  });
}
