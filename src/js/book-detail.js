import { getAuthorBio } from './AuthorService.mjs';
import { getBookCoverUrl, getBookDetails } from './BookService.mjs';
import {
  addBookNote,
  deleteBookNote,
  getPreviewBook,
  getSavedBookById,
  getSavedBooks,
  saveBook,
  updateBookProgress,
  updateBookShelf,
  updateHeaderBadge,
} from './StorageService.mjs';
import { escapeHtml, formatShortDate, showToast } from './utils.mjs';

const detailRoot = document.getElementById('book-detail-root');

function resolveTargetBookId() {
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('id');
  if (queryId && queryId.trim()) {
    return queryId.trim();
  }
  const saved = getSavedBooks();
  if (saved.length > 0) {
    return saved[0].id;
  }
  // Classic Open Library work fallback when opened directly with no query parameter
  return 'OL45883W';
}

function renderNotesList(book) {
  const notes = Array.isArray(book.notes) ? book.notes : [];
  if (notes.length === 0) {
    return '<p class="journal-empty">No notes or quotes recorded yet. Save this book and log your thoughts above.</p>';
  }

  return notes
    .map(
      (note) => `
      <article class="journal-entry ${note.type === 'quote' ? 'journal-entry--quote' : ''}" data-note-id="${escapeHtml(note.id)}">
        <div class="journal-entry-meta">
          <span class="journal-type-tag">${note.type === 'quote' ? 'Quote' : 'Note'}</span>
          <span class="journal-date">${escapeHtml(formatShortDate(note.createdAt))}</span>
          <button type="button" class="btn-delete-note" data-note-id="${escapeHtml(note.id)}" aria-label="Delete note">Delete</button>
        </div>
        <p class="journal-text">${escapeHtml(note.text)}</p>
      </article>`,
    )
    .join('');
}

function renderAuthorCompanionHtml(bio, authorName) {
  if (!bio) {
    return `
      <div class="author-companion-box">
        <h2 class="section-spec">AUTHOR COMPANION // WIKIPEDIA</h2>
        <h3>${escapeHtml(authorName)}</h3>
        <p class="author-bio-text">No encyclopedic biography match was returned by Wikipedia for "${escapeHtml(authorName)}".</p>
      </div>`;
  }

  return `
    <div class="author-companion-box">
      <h2 class="section-spec">AUTHOR COMPANION // WIKIPEDIA</h2>
      <div class="author-companion-header">
        ${bio.photoUrl ? `<img src="${escapeHtml(bio.photoUrl)}" alt="${escapeHtml(bio.name)}" class="author-avatar" />` : ''}
        <div>
          <h3>${escapeHtml(bio.name)}</h3>
          <p class="author-role">${escapeHtml(bio.description)}</p>
        </div>
      </div>
      <p class="author-bio-text">${escapeHtml(bio.extract)}</p>
      ${bio.wikiUrl ? `<a href="${escapeHtml(bio.wikiUrl)}" target="_blank" rel="noopener noreferrer" class="wiki-link">Read full biography on Wikipedia</a>` : ''}
    </div>`;
}

function renderBookDetail(book, workDetails, authorBio) {
  if (!detailRoot) return;

  const savedBook = getSavedBookById(book.id);
  const activeBook = savedBook || book;
  const isSaved = Boolean(savedBook);

  const coverUrl =
    (activeBook.coverId && getBookCoverUrl(activeBook.coverId, 'L')) ||
    (workDetails?.coverId && workDetails.coverLargeUrl) ||
    activeBook.coverUrl;

  const description =
    workDetails?.description ||
    activeBook.description ||
    'Open Library does not include an extended synopsis for this work edition yet. You can still track your pages and write personal notes below.';

  const subjects =
    (workDetails?.subjects && workDetails.subjects.length > 0
      ? workDetails.subjects
      : activeBook.subjects) || [];

  const totalPages = Number(activeBook.totalPages) || Number(activeBook.pages) || 250;
  const currentPage = Number(activeBook.currentPage) || 0;
  const percent = Math.min(100, Math.round((currentPage / totalPages) * 100));
  const iaId = activeBook.iaId || workDetails?.iaId || null;
  const openLibraryUrl = `https://openlibrary.org/works/${encodeURIComponent(activeBook.id)}`;
  const canReadEmbedded = Boolean(activeBook.isReadable && iaId);

  document.title = `${activeBook.title} | PageTurn`;

  detailRoot.innerHTML = `
    <div class="detail-grid">
      <!-- Left Column: Jacket, Shelf Control & Progress -->
      <aside class="detail-sidebar">
        <div class="detail-cover-frame">
          <img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(activeBook.title)} cover" class="detail-cover-img" />
        </div>

        <div class="detail-control-box">
          <span class="section-spec">LIBRARY STATUS</span>
          <div class="shelf-select-row">
            <select id="detail-shelf-select" class="shelf-dropdown" aria-label="Choose reading shelf">
              <option value="want" ${activeBook.shelf === 'want' ? 'selected' : ''}>Want to Read</option>
              <option value="reading" ${activeBook.shelf === 'reading' ? 'selected' : ''}>Currently Reading</option>
              <option value="completed" ${activeBook.shelf === 'completed' ? 'selected' : ''}>Completed</option>
            </select>
            <button type="button" id="detail-save-btn" class="btn-primary btn-compact">
              <span>${isSaved ? 'Update Shelf' : 'Save Book'}</span>
            </button>
          </div>

          <div class="detail-progress-block ${isSaved ? '' : 'hide'}" id="detail-progress-block">
            <div class="progress-labels">
              <span>Reading Progress: ${percent}%</span>
              <span>${currentPage} / ${totalPages} pages</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${percent}%;"></div>
            </div>
            <div class="page-input-row">
              <label for="detail-page-input" class="page-label">Page</label>
              <input
                type="number"
                id="detail-page-input"
                class="page-input"
                min="0"
                max="${totalPages}"
                value="${currentPage}"
                aria-label="Update current page"
              />
              <button type="button" id="detail-update-progress-btn" class="btn-secondary">Log Pages</button>
            </div>
          </div>
        </div>

        <dl class="detail-specs-list">
          <div class="spec-row">
            <dt>First Published</dt>
            <dd>${escapeHtml(workDetails?.firstPublishDate || activeBook.year || 'Unknown')}</dd>
          </div>
          <div class="spec-row">
            <dt>Estimated Length</dt>
            <dd>${totalPages} pages</dd>
          </div>
          ${
            activeBook.isbn
              ? `<div class="spec-row"><dt>ISBN</dt><dd>${escapeHtml(activeBook.isbn)}</dd></div>`
              : ''
          }
          <div class="spec-row">
            <dt>Open Library ID</dt>
            <dd>${escapeHtml(activeBook.id)}</dd>
          </div>
        </dl>
      </aside>

      <!-- Right Column: Literary Synopsis, Wikipedia Author Companion & Personal Journal -->
      <div class="detail-main">
        <header class="detail-title-header">
          <h1 class="detail-title">${escapeHtml(activeBook.title)}</h1>
          <p class="detail-author">by ${escapeHtml(activeBook.author)}</p>
        </header>

        ${
          subjects.length > 0
            ? `<div class="detail-subjects">${subjects
                .map((s) => `<span class="subject-tag">${escapeHtml(s)}</span>`)
                .join('')}</div>`
            : ''
        }

        <section class="detail-synopsis">
          <h2 class="section-spec">EDITION SYNOPSIS</h2>
          <p>${escapeHtml(description)}</p>
          ${
            workDetails?.excerpt
              ? `<blockquote class="work-excerpt">"${escapeHtml(workDetails.excerpt)}"</blockquote>`
              : ''
          }
        </section>

        <section class="detail-reader-section" aria-label="Read or Borrow Volume">
          <div class="reader-bar">
            <div>
              <h2 class="section-spec">DIGITAL EDITION ACCESS</h2>
              <p class="reader-status-text">${
                canReadEmbedded
                  ? 'Full public-domain text is available to read directly inside PageTurn.'
                  : 'This edition is protected or borrowable only. Open it on Open Library to preview or borrow with a free library account.'
              }</p>
            </div>
            <div class="reader-actions">
              ${
                canReadEmbedded
                  ? `<button type="button" id="toggle-reader-btn" class="btn-primary btn-compact" aria-expanded="false"><span>Read Full Book</span></button>`
                  : ''
              }
              <a href="${escapeHtml(openLibraryUrl)}" target="_blank" rel="noopener noreferrer" class="btn-view-detail">
                ${canReadEmbedded ? 'Open on Open Library' : 'Preview / Borrow on Open Library'}
              </a>
            </div>
          </div>
          ${
            canReadEmbedded
              ? `<div id="embedded-reader-wrap" class="embedded-reader-wrap hide" data-embed-url="https://archive.org/embed/${escapeHtml(iaId)}"></div>`
              : ''
          }
        </section>

        <section class="detail-author-section" id="detail-author-container">
          ${renderAuthorCompanionHtml(authorBio, activeBook.primaryAuthor || activeBook.author)}
        </section>

        <section class="detail-journal-section" aria-label="Personal Reading Notes and Quotes">
          <div class="journal-header">
            <h2 class="section-spec">PERSONAL JOURNAL // NOTES &amp; QUOTES</h2>
            <span class="journal-count">${Array.isArray(activeBook.notes) ? activeBook.notes.length : 0} entries</span>
          </div>

          <form id="journal-form" class="journal-form">
            <div class="journal-type-row">
              <label class="journal-radio">
                <input type="radio" name="note-type" value="note" checked />
                <span>Reading Note</span>
              </label>
              <label class="journal-radio">
                <input type="radio" name="note-type" value="quote" />
                <span>Book Quote</span>
              </label>
            </div>
            <textarea
              id="journal-textarea"
              class="journal-textarea"
              rows="3"
              placeholder="Write a chapter reflection, key takeaway, or favorite passage..."
              required
              aria-label="Reading note or quote"
            ></textarea>
            <div class="journal-submit-row">
              <button type="submit" class="btn-primary btn-compact">
                <span>Save Entry</span>
              </button>
            </div>
          </form>

          <div id="journal-entries-list" class="journal-entries-list">
            ${renderNotesList(activeBook)}
          </div>
        </section>
      </div>
    </div>
  `;

  wireDetailInteractions(activeBook, workDetails, authorBio);
}

function wireDetailInteractions(currentBook, workDetails, authorBio) {
  const shelfSelect = document.getElementById('detail-shelf-select');
  const saveBtn = document.getElementById('detail-save-btn');
  const updateProgressBtn = document.getElementById('detail-update-progress-btn');
  const pageInput = document.getElementById('detail-page-input');
  const journalForm = document.getElementById('journal-form');
  const journalTextarea = document.getElementById('journal-textarea');
  const journalList = document.getElementById('journal-entries-list');
  const toggleReaderBtn = document.getElementById('toggle-reader-btn');
  const readerWrap = document.getElementById('embedded-reader-wrap');

  if (toggleReaderBtn && readerWrap) {
    toggleReaderBtn.addEventListener('click', () => {
      const isHidden = readerWrap.classList.contains('hide');
      if (isHidden) {
        if (!readerWrap.querySelector('iframe')) {
          const embedUrl = readerWrap.dataset.embedUrl;
          readerWrap.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" title="Book Reader for ${escapeHtml(currentBook.title)}" class="book-reader-frame" allowfullscreen loading="lazy"></iframe>`;
        }
        readerWrap.classList.remove('hide');
        toggleReaderBtn.setAttribute('aria-expanded', 'true');
        toggleReaderBtn.innerHTML = '<span>Close Reader</span>';
      } else {
        readerWrap.classList.add('hide');
        toggleReaderBtn.setAttribute('aria-expanded', 'false');
        toggleReaderBtn.innerHTML = '<span>Read Full Book</span>';
      }
    });
  }

  if (saveBtn && shelfSelect) {
    saveBtn.addEventListener('click', () => {
      const selectedShelf = shelfSelect.value;
      if (getSavedBookById(currentBook.id)) {
        updateBookShelf(currentBook.id, selectedShelf);
        showToast('Updated reading shelf');
      } else {
        saveBook(currentBook, selectedShelf);
        showToast(`Saved "${currentBook.title}" to your bookshelf`);
      }
      renderBookDetail(currentBook, workDetails, authorBio);
    });
  }

  if (updateProgressBtn && pageInput) {
    updateProgressBtn.addEventListener('click', () => {
      if (!getSavedBookById(currentBook.id)) {
        saveBook(currentBook, 'reading');
      }
      updateBookProgress(currentBook.id, pageInput.value);
      showToast('Updated page milestone');
      renderBookDetail(currentBook, workDetails, authorBio);
    });
  }

  if (journalForm && journalTextarea) {
    journalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = journalTextarea.value.trim();
      if (!text) return;

      const selectedTypeInput = journalForm.querySelector('input[name="note-type"]:checked');
      const noteType = selectedTypeInput ? selectedTypeInput.value : 'note';

      // Auto-save book onto shelf if user writes a note directly from discovery preview
      if (!getSavedBookById(currentBook.id)) {
        const shelf = shelfSelect ? shelfSelect.value : 'reading';
        saveBook(currentBook, shelf);
      }

      addBookNote(currentBook.id, text, noteType);
      showToast(noteType === 'quote' ? 'Saved quote to journal' : 'Saved note to journal');
      renderBookDetail(currentBook, workDetails, authorBio);
    });
  }

  if (journalList) {
    journalList.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('.btn-delete-note');
      if (deleteBtn) {
        const noteId = deleteBtn.dataset.noteId;
        if (deleteBookNote(currentBook.id, noteId)) {
          showToast('Deleted journal entry');
          renderBookDetail(currentBook, workDetails, authorBio);
        }
      }
    });
  }
}

async function initBookDetailPage() {
  updateHeaderBadge();
  const bookId = resolveTargetBookId();

  const saved = getSavedBookById(bookId);
  const preview = getPreviewBook(bookId);
  const baseBook = saved ||
    preview || {
      id: bookId,
      title: 'Loading Volume...',
      author: 'Loading Author...',
      primaryAuthor: '',
      year: 'Unknown',
      pages: 250,
      coverId: null,
      coverUrl: getBookCoverUrl(null),
      subjects: [],
    };

  const workDetails = await getBookDetails(bookId);

  const mergedBook = {
    ...baseBook,
    title: baseBook.title && baseBook.title !== 'Loading Volume...' ? baseBook.title : workDetails?.title || 'Untitled Book',
    author:
      baseBook.author && baseBook.author !== 'Loading Author...'
        ? baseBook.author
        : workDetails?.author || 'Unknown Author',
    primaryAuthor: baseBook.primaryAuthor || workDetails?.primaryAuthor || workDetails?.author || '',
    coverId: baseBook.coverId || workDetails?.coverId || null,
    coverUrl:
      baseBook.coverId
        ? getBookCoverUrl(baseBook.coverId, 'M')
        : workDetails?.coverLargeUrl || baseBook.coverUrl,
    subjects: baseBook.subjects?.length ? baseBook.subjects : workDetails?.subjects || [],
    iaId: baseBook.iaId || workDetails?.iaId || null,
    isReadable: Boolean(baseBook.isReadable),
  };

  if (!mergedBook.title || mergedBook.title === 'Untitled Book') {
    if (detailRoot) {
      detailRoot.innerHTML = `
        <div class="state-message">
          <p>Could not find details for volume ID "${escapeHtml(bookId)}". Return to <a href="./index.html" class="wiki-link">Discover</a>.</p>
        </div>`;
    }
    return;
  }

  const authorBio = mergedBook.primaryAuthor ? await getAuthorBio(mergedBook.primaryAuthor) : null;
  renderBookDetail(mergedBook, workDetails, authorBio);
}

initBookDetailPage();
