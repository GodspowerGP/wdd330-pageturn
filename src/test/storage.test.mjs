import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory localStorage mock for Node test environment
const memoryStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
  setItem: (k, v) => memoryStore.set(k, String(v)),
  removeItem: (k) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
};

import {
  addBookNote,
  clearSavedBooks,
  deleteBookNote,
  getBookshelfStats,
  getSavedBookById,
  saveBook,
  updateBookProgress,
} from '../js/StorageService.mjs';

const sampleBook = {
  id: 'OL45883W',
  title: 'Fantastic Mr. Fox',
  author: 'Roald Dahl',
  primaryAuthor: 'Roald Dahl',
  pages: 120,
  totalPages: 120,
};

test('saveBook, updateBookProgress, and getBookshelfStats handle shelf transitions', () => {
  clearSavedBooks();
  assert.equal(saveBook(sampleBook, 'want'), true);

  let stats = getBookshelfStats();
  assert.equal(stats.total, 1);
  assert.equal(stats.want, 1);

  // Logging progress moves book from want -> reading
  updateBookProgress('OL45883W', 45);
  let stored = getSavedBookById('OL45883W');
  assert.equal(stored.currentPage, 45);
  assert.equal(stored.shelf, 'reading');

  // Reaching total pages completes the book and clamps overflow
  updateBookProgress('OL45883W', 200);
  stored = getSavedBookById('OL45883W');
  assert.equal(stored.currentPage, 120);
  assert.equal(stored.shelf, 'completed');

  stats = getBookshelfStats();
  assert.equal(stats.completed, 1);
  assert.equal(stats.totalPagesRead, 120);
});

test('addBookNote and deleteBookNote manage dated notes and quotes', () => {
  clearSavedBooks();
  saveBook(sampleBook, 'reading');

  const note = addBookNote('OL45883W', 'Great opening chapter.', 'note');
  const quote = addBookNote('OL45883W', 'We are all different, but there is something kind of fantastic about that.', 'quote');

  assert.ok(note && note.id);
  assert.equal(note.type, 'note');
  assert.equal(quote.type, 'quote');

  let stored = getSavedBookById('OL45883W');
  assert.equal(stored.notes.length, 2);

  const deleted = deleteBookNote('OL45883W', note.id);
  assert.equal(deleted, true);

  stored = getSavedBookById('OL45883W');
  assert.equal(stored.notes.length, 1);
  assert.equal(stored.notes[0].id, quote.id);
});
