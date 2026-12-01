import { getAuthorBio } from './AuthorService.mjs';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '';
  try {
    return new Date(isoDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}

export function initModalListeners(modalOverlay, modalCloseBtn) {
  if (!modalCloseBtn || !modalOverlay) return;

  modalCloseBtn.addEventListener('click', () => modalOverlay.classList.add('hide'));
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) modalOverlay.classList.add('hide');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalOverlay.classList.contains('hide')) {
      modalOverlay.classList.add('hide');
    }
  });
}

export async function showAuthorModal(modalOverlay, modalContent, authorName, bookTitle) {
  if (!modalOverlay || !modalContent) return;

  modalContent.innerHTML = `
    <div style="text-align:center; padding: 2rem 0;">
      <div class="spinner"></div>
      <p>Fetching author bio from Wikipedia API for <strong>${escapeHtml(authorName)}</strong>...</p>
    </div>`;
  modalOverlay.classList.remove('hide');

  const bio = await getAuthorBio(authorName);

  if (!bio) {
    modalContent.innerHTML = `
      <h3 id="modal-title" style="font-size:1.3rem; margin-bottom:0.5rem; color:var(--navy-slate-dark);">${escapeHtml(authorName)}</h3>
      <p style="color:var(--navy-muted); font-size:0.9rem; margin-bottom:1rem;">Author of <em>${escapeHtml(bookTitle)}</em></p>
      <p>No detailed encyclopedic summary found on Wikipedia for this author name. You can still save this book to your bookshelf!</p>`;
    return;
  }

  modalContent.innerHTML = `
    <div class="modal-header">
      ${bio.photoUrl ? `<img src="${escapeHtml(bio.photoUrl)}" alt="${escapeHtml(bio.name)}" class="author-avatar" />` : ''}
      <div>
        <h3 id="modal-title">${escapeHtml(bio.name)}</h3>
        <p>${escapeHtml(bio.description)}</p>
      </div>
    </div>
    <div class="modal-body">
      <p>${escapeHtml(bio.extract)}</p>
      ${bio.wikiUrl ? `<p><a href="${escapeHtml(bio.wikiUrl)}" target="_blank" rel="noopener noreferrer" class="wiki-link">Read full Wikipedia article</a></p>` : ''}
    </div>`;
}
