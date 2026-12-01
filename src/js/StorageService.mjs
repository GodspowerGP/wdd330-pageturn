const STORAGE_KEY = 'pageturn_library';
const PREVIEW_KEY = 'pageturn_preview_books';

export function getSavedBooks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setSavedBooks(books) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    dispatchBookshelfUpdate();
    return true;
  } catch {
    return false;
  }
}

export function clearSavedBooks() {
  return setSavedBooks([]);
}

export function isBookSaved(bookId) {
  if (!bookId) return false;
  const books = getSavedBooks();
  return books.some((b) => b.id === bookId);
}

export function getSavedBookById(bookId) {
  if (!bookId) return null;
  const books = getSavedBooks();
  return books.find((b) => b.id === bookId) || null;
}

export function savePreviewBook(book) {
  if (!book || !book.id || typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(PREVIEW_KEY);
    const cache = raw ? JSON.parse(raw) : {};
    cache[book.id] = book;
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(cache));
  } catch {
    // Ignore sessionStorage quota or private-mode restrictions
  }
}

export function getPreviewBook(bookId) {
  if (!bookId || typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PREVIEW_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    return cache[bookId] || null;
  } catch {
    return null;
  }
}

export function saveBook(book, shelf = 'want') {
  if (!book || !book.id) return false;
  const books = getSavedBooks();
  const existingIndex = books.findIndex((b) => b.id === book.id);

  const entry = {
    ...book,
    shelf: shelf || 'want',
    savedAt: new Date().toISOString(),
    currentPage: book.currentPage || 0,
    totalPages: Number(book.totalPages) || Number(book.pages) || 250,
    notes: Array.isArray(book.notes) ? book.notes : [],
  };

  if (existingIndex >= 0) {
    books[existingIndex] = {
      ...books[existingIndex],
      ...entry,
      notes: books[existingIndex].notes || entry.notes,
    };
  } else {
    books.unshift(entry);
  }

  setSavedBooks(books);
  return true;
}

export function removeBook(bookId) {
  if (!bookId) return false;
  const books = getSavedBooks().filter((b) => b.id !== bookId);
  setSavedBooks(books);
  return true;
}

export function updateBookShelf(bookId, newShelf) {
  if (!bookId || !newShelf) return false;
  const books = getSavedBooks();
  const book = books.find((b) => b.id === bookId);
  if (!book) return false;

  book.shelf = newShelf;
  book.updatedAt = new Date().toISOString();
  setSavedBooks(books);
  return true;
}

export function updateBookProgress(bookId, currentPage) {
  if (!bookId) return false;
  const books = getSavedBooks();
  const book = books.find((b) => b.id === bookId);
  if (!book) return false;

  const maxPages = Number(book.totalPages) || 250;
  const parsed = Math.max(0, Number.parseInt(currentPage, 10) || 0);
  const current = Math.min(parsed, maxPages);

  book.currentPage = current;
  if (maxPages > 0 && current >= maxPages) {
    book.shelf = 'completed';
  } else if (current > 0 && book.shelf === 'want') {
    book.shelf = 'reading';
  }
  book.updatedAt = new Date().toISOString();
  setSavedBooks(books);
  return true;
}

export function addBookNote(bookId, text, type = 'note') {
  const cleanText = String(text || '').trim();
  if (!bookId || !cleanText) return null;

  const books = getSavedBooks();
  const book = books.find((b) => b.id === bookId);
  if (!book) return null;

  if (!Array.isArray(book.notes)) {
    book.notes = [];
  }

  const noteEntry = {
    id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: type === 'quote' ? 'quote' : 'note',
    text: cleanText,
    createdAt: new Date().toISOString(),
  };

  book.notes.unshift(noteEntry);
  book.updatedAt = new Date().toISOString();
  setSavedBooks(books);
  return noteEntry;
}

export function deleteBookNote(bookId, noteId) {
  if (!bookId || !noteId) return false;
  const books = getSavedBooks();
  const book = books.find((b) => b.id === bookId);
  if (!book || !Array.isArray(book.notes)) return false;

  const initialLength = book.notes.length;
  book.notes = book.notes.filter((n) => n.id !== noteId);
  if (book.notes.length === initialLength) return false;

  book.updatedAt = new Date().toISOString();
  setSavedBooks(books);
  return true;
}

export function getBookshelfCount() {
  return getSavedBooks().length;
}

export function getBookshelfStats() {
  const books = getSavedBooks();
  const total = books.length;
  const reading = books.filter((b) => b.shelf === 'reading').length;
  const completed = books.filter((b) => b.shelf === 'completed').length;
  const want = books.filter((b) => b.shelf === 'want').length;
  const totalPagesRead = books.reduce((sum, b) => sum + (Number(b.currentPage) || 0), 0);

  return { total, reading, completed, want, totalPagesRead };
}

function dispatchBookshelfUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pageturn:shelf-updated'));
    updateHeaderBadge();
  }
}

export function updateHeaderBadge() {
  if (typeof document === 'undefined') return;
  const badge = document.querySelector('#bookshelf-count-badge');
  if (!badge) return;

  const count = getBookshelfCount();
  badge.textContent = count;
  if (count > 0) {
    badge.classList.remove('hide');
  } else {
    badge.classList.add('hide');
  }
}
