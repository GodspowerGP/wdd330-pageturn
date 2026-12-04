import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBookCoverUrl,
  normalizeBookData,
  normalizeWorkDetails,
} from '../js/BookService.mjs';

test('getBookCoverUrl returns standard Open Library URL when ID exists', () => {
  const url = getBookCoverUrl(8235114, 'M');
  assert.equal(url, 'https://covers.openlibrary.org/b/id/8235114-M.jpg');
});

test('getBookCoverUrl returns SVG fallback URI when ID is missing or 0', () => {
  const url = getBookCoverUrl(null);
  assert.ok(url.startsWith('data:image/svg+xml'));
});

test('normalizeBookData handles search.json doc objects correctly', () => {
  const sampleDoc = {
    key: '/works/OL45883W',
    title: 'Fantastic Mr. Fox',
    author_name: ['Roald Dahl'],
    first_publish_year: 1970,
    number_of_pages_median: 96,
    cover_i: 8235114,
    subject: ['Children', 'Foxes', 'Humorous stories'],
    isbn: ['9780141301068'],
    ebook_access: 'public',
    public_scan_b: true,
    ia: ['fantasticmrfox00dahl'],
  };

  const normalized = normalizeBookData(sampleDoc);
  assert.equal(normalized.id, 'OL45883W');
  assert.equal(normalized.title, 'Fantastic Mr. Fox');
  assert.equal(normalized.author, 'Roald Dahl');
  assert.equal(normalized.primaryAuthor, 'Roald Dahl');
  assert.equal(normalized.year, 1970);
  assert.equal(normalized.pages, 96);
  assert.equal(normalized.coverUrl, 'https://covers.openlibrary.org/b/id/8235114-M.jpg');
  assert.equal(normalized.subjects.length, 3);
  assert.equal(normalized.isReadable, true);
  assert.equal(normalized.iaId, 'fantasticmrfox00dahl');
});

test('normalizeBookData falls back gracefully when fields are absent', () => {
  const empty = normalizeBookData({});
  assert.equal(empty.title, 'Untitled Book');
  assert.equal(empty.author, 'Unknown Author');
  assert.equal(empty.year, 'Unknown');
  assert.equal(empty.pages, 250);
  assert.ok(empty.coverUrl.startsWith('data:image/svg+xml'));
});

test('normalizeWorkDetails extracts string and object descriptions cleanly', () => {
  const workWithObjectDesc = {
    key: '/works/OL45883W',
    title: 'Fantastic Mr. Fox',
    description: { type: '/type/text', value: 'A clever fox outsmarts three farmers.' },
    first_publish_date: '1970',
    covers: [8235114],
    subjects: ['Children', 'Fiction'],
    excerpts: [{ excerpt: 'Boggis, Bunce, and Bean...' }],
  };

  const details = normalizeWorkDetails(workWithObjectDesc, 'OL45883W');
  assert.equal(details.id, 'OL45883W');
  assert.equal(details.description, 'A clever fox outsmarts three farmers.');
  assert.equal(details.firstPublishDate, '1970');
  assert.equal(details.coverLargeUrl, 'https://covers.openlibrary.org/b/id/8235114-L.jpg');
  assert.equal(details.excerpt, 'Boggis, Bunce, and Bean...');
});
