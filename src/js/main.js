import { getBooksBySubject, searchBooks } from './BookService.mjs';
import {
  isBookSaved,
  saveBook,
  savePreviewBook,
  updateHeaderBadge,
} from './StorageService.mjs';
import {
  capitalize,
  escapeHtml,
  initModalListeners,
  showAuthorModal,
  showToast,
} from './utils.mjs';

const searchForm = document.getElementById('book-search-form');
const searchInput = document.getElementById('search-input');
const resultsGrid = document.getElementById('book-results-grid');
const resultsHeading = document.getElementById('results-heading');
const resultsCount = document.getElementById('results-count');
const genreChips = document.querySelectorAll('.genre-chip');
const modalOverlay = document.getElementById('author-modal');
const modalContent = document.getElementById('modal-content');
const modalCloseBtn = document.getElementById('modal-close-btn');

let currentBooks = [];

function renderBookCards(books) {
  currentBooks = books;
  if (!resultsGrid) return;

  if (!books || books.length === 0) {
    resultsGrid.innerHTML = `
      <div class="state-message">
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
        </svg>
        <p>No books found. Try a different title, author, or genre.</p>
      </div>`;
    if (resultsCount) resultsCount.textContent = '0 books';
    return;
  }

  if (resultsCount) resultsCount.textContent = `${books.length} books found`;

  resultsGrid.innerHTML = books
    .map((book) => {
      const saved = isBookSaved(book.id);
      const detailUrl = `./book-detail.html?id=${encodeURIComponent(book.id)}`;
      const subjectTags = (book.subjects || [])
        .slice(0, 3)
        .map((s) => `<span class="subject-tag">${escapeHtml(s)}</span>`)
        .join('');

      return `
      <article class="book-card" data-id="${escapeHtml(book.id)}">
        <a href="${detailUrl}" class="book-cover-wrap book-detail-trigger" data-id="${escapeHtml(book.id)}" aria-label="View details for ${escapeHtml(book.title)}">
          <img
            src="${escapeHtml(book.coverUrl)}"
            alt="${escapeHtml(book.title)} cover"
            class="book-cover-img"
            loading="lazy"
          />
        </a>
        <div class="book-info">
          <h3 class="book-title" title="${escapeHtml(book.title)}">
            <a href="${detailUrl}" class="book-title-link book-detail-trigger" data-id="${escapeHtml(book.id)}">${escapeHtml(book.title)}</a>
          </h3>
          <p class="book-author">by ${escapeHtml(book.author)}</p>
          <div class="book-meta">
            <span class="meta-pill">${escapeHtml(book.year)}</span>
            <span>~${book.pages} pages</span>
            ${book.isReadable && book.iaId ? '<span class="readable-pill">Read Free</span>' : ''}
          </div>
          <div class="book-subjects">
            ${subjectTags}
          </div>
          <div class="card-actions">
            <div class="shelf-select-row">
              <select class="shelf-dropdown" aria-label="Choose shelf for ${escapeHtml(book.title)}">
                <option value="want">Want to Read</option>
                <option value="reading">Currently Reading</option>
                <option value="completed">Completed</option>
              </select>
              <button type="button" class="btn-save-shelf" data-id="${escapeHtml(book.id)}">
                ${saved ? 'Saved' : 'Add'}
              </button>
            </div>
            <div class="card-secondary-actions">
              <a href="${detailUrl}" class="btn-view-detail book-detail-trigger" data-id="${escapeHtml(book.id)}">Book Details</a>
              <button type="button" class="btn-view-author" data-author="${escapeHtml(book.primaryAuthor)}" data-title="${escapeHtml(book.title)}">
                Author Bio
              </button>
            </div>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

async function handleSearch(query) {
  if (!query) return;

  resultsGrid.innerHTML = `
    <div class="state-message">
      <div class="spinner"></div>
      <p>Searching Open Library catalog for "${escapeHtml(query)}"...</p>
    </div>`;

  if (resultsHeading) resultsHeading.textContent = `Search results for "${query}"`;

  try {
    const books = await searchBooks(query, 24);
    renderBookCards(books);
  } catch {
    resultsGrid.innerHTML = `
      <div class="state-message">
        <p>Could not connect to Open Library API. Please check your internet connection and try again.</p>
      </div>`;
    if (resultsCount) resultsCount.textContent = 'Error loading';
  }
}

async function loadCategory(genre) {
  genreChips.forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.genre === genre);
  });

  resultsGrid.innerHTML = `
    <div class="state-message">
      <div class="spinner"></div>
      <p>Loading ${genre === 'all' ? 'featured' : genre} books from Open Library...</p>
    </div>`;

  if (resultsHeading) {
    resultsHeading.textContent = genre === 'all' ? 'Featured Works' : `${capitalize(genre)} Works`;
  }

  try {
    const subject = genre === 'all' ? 'popular' : genre;
    const books = await getBooksBySubject(subject, 24);
    renderBookCards(books);
  } catch {
    resultsGrid.innerHTML = `
      <div class="state-message">
        <p>Could not load books for this genre. Please try again shortly.</p>
      </div>`;
  }
}

function initListeners() {
  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = searchInput.value.trim();
      if (q) handleSearch(q);
    });
  }

  genreChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const genre = chip.dataset.genre;
      loadCategory(genre);
    });
  });

  if (resultsGrid) {
    resultsGrid.addEventListener('click', (e) => {
      const detailLink = e.target.closest('.book-detail-trigger');
      if (detailLink) {
        const bookId = detailLink.dataset.id;
        const book = currentBooks.find((b) => b.id === bookId);
        if (book) savePreviewBook(book);
      }

      const saveBtn = e.target.closest('.btn-save-shelf');
      if (saveBtn) {
        const bookId = saveBtn.dataset.id;
        const book = currentBooks.find((b) => b.id === bookId);
        if (book) {
          const row = saveBtn.closest('.shelf-select-row');
          const dropdown = row ? row.querySelector('.shelf-dropdown') : null;
          const shelf = dropdown ? dropdown.value : 'want';

          saveBook(book, shelf);
          saveBtn.textContent = 'Saved';
          showToast(
            `Saved "${book.title}" to "${shelf === 'reading' ? 'Currently Reading' : shelf === 'completed' ? 'Completed' : 'Want to Read'}"`,
          );
        }
      }

      const authorBtn = e.target.closest('.btn-view-author');
      if (authorBtn) {
        const author = authorBtn.dataset.author;
        const title = authorBtn.dataset.title;
        showAuthorModal(modalOverlay, modalContent, author, title);
      }
    });
  }

  initModalListeners(modalOverlay, modalCloseBtn);
}

// Initial Boot
updateHeaderBadge();
initListeners();
loadCategory('all');
