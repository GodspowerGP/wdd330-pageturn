# PageTurn — Reading Tracker & Author Companion

**Course:** WDD 330 – Web Frontend Development II  
**Author:** Ulonna Godspower  
**Live Site:** [https://godspowergp.github.io/wdd330-pageturn/](https://godspowergp.github.io/wdd330-pageturn/)  
**Trello Board:** [https://trello.com/b/mKDOf24W](https://trello.com/b/mKDOf24W)

---

## Project Overview

**PageTurn** is a minimalist editorial reading tracker and author companion web application built with vanilla JavaScript, responsive CSS, and live external REST APIs.

### Week 05 Deliverables (Search & Core Bookshelf)
1. **Open Library REST API Integration (`BookService.mjs`):** Dynamic search across millions of books by title, author, or keyword.
2. **Subject & Genre Quick Filters:** Category browsing across Fiction, Fantasy, Mystery, Science, History, and Biography.
3. **Author Companion Modal (`AuthorService.mjs`):** Encyclopedic author summaries and portrait photos pulled from the Wikipedia REST API.
4. **Client-Side Bookshelf Persistence (`StorageService.mjs`):** Persistent personal library in `localStorage` categorized by *Want to Read*, *Currently Reading*, and *Completed*.
5. **Reading Progress & Stats Dashboard (`tracker.html`, `tracker.js`):** Interactive page counter, completion percentage bar, and library metrics.

### Week 06 Deliverables (Book Details, Journal & Refinement)
1. **Dedicated Book Detail Page (`book-detail.html`, `book-detail.js`):** Full-edition view fetching extended descriptions and excerpts via Open Library Works API (`getBookDetails`), paired with inline Wikipedia Author Companion biographies.
2. **Personal Reading Journal (Notes & Quotes):** Dated note and quote composer stored persistently per book in `localStorage` (`addBookNote`, `deleteBookNote`).
3. **Bookshelf Live Filtering & Reset (`tracker.html`, `tracker.js`):** Real-time title/author search filter inside the bookshelf alongside a safe library clear action (`clearSavedBooks`).
4. **Shared Utility Module (`utils.mjs`):** Consolidated escaping, date formatting, modal management, and toast alerts across all views.
5. **Proposal Triad Design & Unit Tests:** White editorial canvas with Navy Slate, Warm Amber, and Forest Teal palette, `Merriweather` + `Inter` typography, and expanded unit tests (`books.test.mjs`, `storage.test.mjs`).

---

## Technology Stack

* **HTML5:** Semantic, accessible multi-page markup (`index.html`, `tracker.html`, `book-detail.html`).
* **CSS3:** Responsive layout using Flexbox, CSS Grid, CSS custom properties, frosted glass dock, and keyframe animations.
* **JavaScript (ES6+):** Pure vanilla JavaScript with ES Modules (`.mjs`), `async/await`, Fetch API with `AbortController`, and `localStorage` / `sessionStorage`.
* **Bundler & Tooling:** Vite, ESLint, Node.js Test Runner (`node:test`).
* **Continuous Deployment:** Automated GitHub Pages deployment via GitHub Actions.

---

## Getting Started Locally

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Run automated unit tests
npm test

# Check code style with ESLint
npm run lint

# Build for production
npm run build
```
