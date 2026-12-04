const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';
const OPEN_LIBRARY_SUBJECT_URL = 'https://openlibrary.org/subjects';
const OPEN_LIBRARY_WORKS_URL = 'https://openlibrary.org/works';

export function getBookCoverUrl(coverId, size = 'M') {
  if (coverId && Number(coverId) > 0) {
    return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
  }
  // Clean fallback SVG data URI matched to Proposal Triad Palette
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="260" viewBox="0 0 180 260" fill="none">
    <rect width="180" height="260" rx="6" fill="#0f172a"/>
    <rect x="20" y="24" width="140" height="212" rx="3" stroke="#d97706" stroke-width="1.5" opacity="0.75"/>
    <path d="M44 82h92M44 102h92M44 122h68M44 142h54" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="44" y="176" width="28" height="3" rx="1.5" fill="#0d9488"/>
    <text x="90" y="214" text-anchor="middle" fill="#f8fafc" font-family="Georgia, serif" font-size="12" font-weight="700">PageTurn</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function normalizeBookData(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = raw.key ? raw.key.replace('/works/', '') : String(raw.cover_i || Math.random());
  const title = raw.title || 'Untitled Book';
  const authors = Array.isArray(raw.author_name)
    ? raw.author_name
    : Array.isArray(raw.authors)
      ? raw.authors.map((a) => (typeof a === 'string' ? a : a.name)).filter(Boolean)
      : raw.author
        ? [raw.author]
        : ['Unknown Author'];
  const safeAuthors = authors.length > 0 ? authors : ['Unknown Author'];
  const author = safeAuthors.join(', ');
  const primaryAuthor = safeAuthors[0] || 'Unknown Author';
  const year = raw.first_publish_year || raw.publish_year?.[0] || 'Unknown';
  const pages = Number(raw.number_of_pages_median) || Number(raw.number_of_pages) || 250;
  const coverId = raw.cover_i || raw.cover_id || null;
  const coverUrl = getBookCoverUrl(coverId);
  const subjects = Array.isArray(raw.subject)
    ? raw.subject.slice(0, 4)
    : Array.isArray(raw.subjects)
      ? raw.subjects.slice(0, 4).map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean)
      : [];
  const isbn = Array.isArray(raw.isbn) ? raw.isbn[0] : null;
  const iaId =
    raw.lending_identifier_s ||
    raw.lending_identifier ||
    raw.availability?.identifier ||
    (Array.isArray(raw.ia) ? raw.ia[0] : typeof raw.ia === 'string' ? raw.ia : null);
  const isReadable = Boolean(
    raw.ebook_access === 'public' ||
      raw.public_scan_b === true ||
      raw.public_scan === true ||
      raw.availability?.is_readable === true,
  );
  const ebookAccess =
    raw.ebook_access ||
    (isReadable ? 'public' : iaId ? 'borrowable' : 'no_ebook');

  return {
    id,
    title,
    author,
    primaryAuthor,
    year,
    pages,
    coverId,
    coverUrl,
    subjects,
    isbn,
    iaId,
    isReadable,
    ebookAccess,
  };
}

export function normalizeWorkDetails(raw, workId) {
  if (!raw || typeof raw !== 'object') return null;

  let description = '';
  if (typeof raw.description === 'string') {
    description = raw.description;
  } else if (raw.description && typeof raw.description.value === 'string') {
    description = raw.description.value;
  }

  const covers = Array.isArray(raw.covers) ? raw.covers.filter((id) => Number(id) > 0) : [];
  const coverId = covers[0] || null;
  const subjects = Array.isArray(raw.subjects) ? raw.subjects.slice(0, 8) : [];
  const excerpt =
    Array.isArray(raw.excerpts) && raw.excerpts[0]?.excerpt ? raw.excerpts[0].excerpt : '';

  return {
    id: workId || (raw.key ? raw.key.replace('/works/', '') : ''),
    title: raw.title || 'Untitled Book',
    description: description.trim(),
    firstPublishDate: raw.first_publish_date || null,
    coverId,
    coverLargeUrl: getBookCoverUrl(coverId, 'L'),
    subjects,
    excerpt,
  };
}

export async function getBookDetails(workId) {
  const cleanId = String(workId || '').replace('/works/', '').trim();
  if (!cleanId) return null;

  const url = `${OPEN_LIBRARY_WORKS_URL}/${encodeURIComponent(cleanId)}.json`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const details = normalizeWorkDetails(data, cleanId);

    // Resolve primary author name and any scanned Internet Archive edition ID (ocaid)
    if (Array.isArray(data.authors) && data.authors[0]?.author?.key) {
      try {
        const authorKey = data.authors[0].author.key;
        const authorRes = await fetch(`https://openlibrary.org${authorKey}.json`);
        if (authorRes.ok) {
          const authorJson = await authorRes.json();
          if (authorJson?.name) {
            details.author = authorJson.name;
            details.primaryAuthor = authorJson.name;
          }
        }
      } catch {
        // Author resolution is best-effort enhancement
      }
    }

    try {
      const editionsRes = await fetch(`${OPEN_LIBRARY_WORKS_URL}/${encodeURIComponent(cleanId)}/editions.json?limit=8`);
      if (editionsRes.ok) {
        const editionsJson = await editionsRes.json();
        const entries = Array.isArray(editionsJson.entries) ? editionsJson.entries : [];
        const withScan = entries.find((e) => e.ocaid);
        if (withScan?.ocaid) {
          details.iaId = withScan.ocaid;
        }
      }
    } catch {
      // Editions lookup is optional enhancement
    }

    return details;
  } catch {
    return null;
  }
}

export async function searchBooks(query, limit = 20) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const url = `${OPEN_LIBRARY_SEARCH_URL}?q=${encodeURIComponent(trimmed)}&limit=${limit}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Open Library API responded with status ${response.status}`);
    }

    const data = await response.json();
    const docs = Array.isArray(data.docs) ? data.docs : [];
    return docs.map(normalizeBookData).filter(Boolean);
  } finally {
    clearTimeout(timeout);
  }
}

export async function getBooksBySubject(subject, limit = 20) {
  const cleanSubject = String(subject || 'fiction').trim().toLowerCase().replace(/\s+/g, '_');
  const url = `${OPEN_LIBRARY_SUBJECT_URL}/${encodeURIComponent(cleanSubject)}.json?limit=${limit}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Open Library Subjects API error: ${response.status}`);
    }

    const data = await response.json();
    const works = Array.isArray(data.works) ? data.works : [];
    return works.map(normalizeBookData).filter(Boolean);
  } finally {
    clearTimeout(timeout);
  }
}
