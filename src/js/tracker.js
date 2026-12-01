import {
  clearSavedBooks,
  getBookshelfStats,
  getSavedBooks,
  removeBook,
  updateBookProgress,
  updateBookShelf,
  updateHeaderBadge,
} from './StorageService.mjs';
import {
  capitalize,
  escapeHtml,
  initModalListeners,
  showAuthorModal,
  showToast,
} from './utils.mjs';

const bookshelfGrid = document.getElementById('bookshelf-grid');
const shelfTabs = document.querySelectorAll('.shelf-tab');
const shelfSearchInput = document.getElementById('shelf-search-input');
const visibleCountEl = document.getElementById('library-visible-count');
const clearLibraryBtn = document.getElementById('clear-library-btn');

const statTotal = document.getElementById('stat-total');
const statReading = document.getElementById('stat-reading');
const statCompleted = document.getElementById('stat-completed');
const statPages = document.getElementById('stat-pages');

const modalOverlay = document.getElementById('author-modal');
const modalContent = document.getElementById('modal-content');
const modalCloseBtn = document.getElementById('modal-close-btn');

let activeShelfFilter = 'all';
let activeSearchQuery = '';

function updateStats() {
  const stats = getBookshelfStats();
  if (statTotal) statTotal.textContent = stats.total;
  if (statReading) statReading.textContent = stats.reading;
  if (statCompleted) statCompleted.textContent = stats.completed;
  if (statPages) statPages.textContent = stats.totalPagesRead;
  if (clearLibraryBtn) {
    clearLibraryBtn.classList.toggle('hide', stats.total === 0);
  }
  updateHeaderBadge();
}

function renderBookshelf() {
  updateStats();
  const allBooks = getSavedBooks();

  const shelfFiltered =
    activeShelfFilter === 'all'
      ? allBooks
      : allBooks.filter((b) => b.shelf === activeShelfFilter);

  const query = activeSearchQuery.trim().toLowerCase();
  const filtered = query
    ? shelfFiltered.filter(
        (b) =>
          String(b.title || '').toLowerCase().includes(query) ||
          String(b.author || '').toLowerCase().includes(query),
      )
    : shelfFiltered;

  if (visibleCountEl) {
    visibleCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'volume' : 'volumes'}`;
  }

  if (!bookshelfGrid) return;

  if (filtered.length === 0) {
    let message;
    if (allBooks.length === 0) {
      message =
        'Your bookshelf is empty. Visit <a href="./index.html" class="wiki-link">Discover</a> to add books.';
    } else if (query) {
      message = `No saved books match "${escapeHtml(activeSearchQuery)}".`;
    } else {
      message = `No books currently in "${capitalize(activeShelfFilter)}".`;
    }

    bookshelfGrid.innerHTML = `
      <div class="state-message">
        <p>${message}</p>
      </div>`;
    return;
  }

  bookshelfGrid.innerHTML = filtered
    .map((book) => {
      const currentPage = Number(book.currentPage) || 0;
      const totalPages = Number(book.totalPages) || 250;
      const percent = Math.min(100, Math.round((currentPage / totalPages) * 100));
      const notesCount = Array.isArray(book.notes) ? book.notes.length : 0;
      const detailUrl = `./book-detail.html?id=${encodeURIComponent(book.id)}`;

      return `
      <article class="book-card" data-id="${escapeHtml(book.id)}">
        <a href="${detailUrl}" class="book-cover-wrap" aria-label="Open details and journal for ${escapeHtml(book.title)}">
          <img
            src="${escapeHtml(book.coverUrl)}"
            alt="${escapeHtml(book.title)} cover"
            class="book-cover-img"
            loading="lazy"
          />
        </a>
        <div class="book-info">
          <h4 class="book-title" title="${escapeHtml(book.title)}">
            <a href="${detailUrl}" class="book-title-link">${escapeHtml(book.title)}</a>
          </h4>
          <p class="book-author">by ${escapeHtml(book.author)}</p>

          <!-- Reading Progress Tracker -->
          <div class="progress-group">
            <div class="progress-labels">
              <span>Progress: ${percent}%</span>
              <span>${currentPage} / ${totalPages} pages</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${percent}%;"></div>
            </div>
            <div class="page-input-row">
              <label for="page-input-${escapeHtml(book.id)}" class="page-label">Page</label>
              <input
                type="number"
                id="page-input-${escapeHtml(book.id)}"
                class="page-input"
                min="0"
                max="${totalPages}"
                value="${currentPage}"
                data-id="${escapeHtml(book.id)}"
                aria-label="Update current page for ${escapeHtml(book.title)}"
              />
              <button type="button" class="btn-secondary btn-update-progress" data-id="${escapeHtml(book.id)}">Update</button>
            </div>
          </div>

          <div class="card-actions">
            <div class="shelf-select-row">
              <select class="shelf-dropdown shelf-changer" data-id="${escapeHtml(book.id)}" aria-label="Change shelf">
                <option value="want" ${book.shelf === 'want' ? 'selected' : ''}>Want to Read</option>
                <option value="reading" ${book.shelf === 'reading' ? 'selected' : ''}>Currently Reading</option>
                <option value="completed" ${book.shelf === 'completed' ? 'selected' : ''}>Completed</option>
              </select>
              <button type="button" class="btn-secondary btn-remove-book" data-id="${escapeHtml(book.id)}" title="Remove from shelf">
                Remove
              </button>
            </div>
            <div class="card-secondary-actions">
              <a href="${detailUrl}" class="btn-view-detail">Journal (${notesCount})</a>
              <button type="button" class="btn-view-author" data-author="${escapeHtml(book.primaryAuthor || book.author)}" data-title="${escapeHtml(book.title)}">
                Author Bio
              </button>
            </div>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function initTrackerListeners() {
  shelfTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      shelfTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      activeShelfFilter = tab.dataset.shelf;
      renderBookshelf();
    });
  });

  if (shelfSearchInput) {
    shelfSearchInput.addEventListener('input', (e) => {
      activeSearchQuery = e.target.value;
      renderBookshelf();
    });
  }

  if (clearLibraryBtn) {
    clearLibraryBtn.addEventListener('click', () => {
      const confirmed = window.confirm(
        'Remove all saved books, reading progress, and notes from this browser?',
      );
      if (confirmed) {
        clearSavedBooks();
        renderBookshelf();
        showToast('Bookshelf cleared.');
      }
    });
  }

  if (bookshelfGrid) {
    bookshelfGrid.addEventListener('click', (e) => {
      const progressBtn = e.target.closest('.btn-update-progress');
      if (progressBtn) {
        const bookId = progressBtn.dataset.id;
        const input = document.getElementById(`page-input-${bookId}`);
        if (input) {
          updateBookProgress(bookId, input.value);
          renderBookshelf();
          showToast('Updated reading progress');
        }
      }

      const removeBtn = e.target.closest('.btn-remove-book');
      if (removeBtn) {
        const bookId = removeBtn.dataset.id;
        removeBook(bookId);
        renderBookshelf();
        showToast('Removed book from your bookshelf');
      }

      const authorBtn = e.target.closest('.btn-view-author');
      if (authorBtn) {
        const author = authorBtn.dataset.author;
        const title = authorBtn.dataset.title;
        showAuthorModal(modalOverlay, modalContent, author, title);
      }
    });

    bookshelfGrid.addEventListener('change', (e) => {
      const changer = e.target.closest('.shelf-changer');
      if (changer) {
        const bookId = changer.dataset.id;
        const newShelf = changer.value;
        updateBookShelf(bookId, newShelf);
        renderBookshelf();
        showToast(
          `Moved book to "${newShelf === 'reading' ? 'Currently Reading' : newShelf === 'completed' ? 'Completed' : 'Want to Read'}"`,
        );
      }
    });
  }

  initModalListeners(modalOverlay, modalCloseBtn);

  window.addEventListener('pageturn:shelf-updated', () => {
    updateStats();
  });
}

// Initial Boot
updateStats();
initTrackerListeners();
renderBookshelf();
