# FileSure — Intelligent Company Search (Assessment Concept)

A fast, deterministic, client-side company search web application built for the FileSure internship assessment. Designed for chartered accountants, lawyers, and business owners to find the right company record even when a query is incomplete, misspelled, reordered, or differently formatted.

> **Disclaimer:** This is an internship assessment concept built over a provided dataset of **600 fictional companies** (`public/data/companies.csv`). It does not contain real Indian companies, directors, filings, addresses, or live MCA master data.

## Links

- **Live site:** https://filesure-coral-eight.vercel.app/
- **AI chat link:** https://chatgpt.com/share/6b366287-e4e8-83e8-a9d6-8f3098916bd8?ogimg=plain
- **AI chat Markdown export:** [`ai-chats/chatgpt-verify-and-propose-architecture.md`](ai-chats/chatgpt-verify-and-propose-architecture.md)

---

## Problem Statement

Users rarely type a registered Indian company name exactly as it appears in official records. Common real-world challenges found in this dataset include:

- **Duplicate legal names:** 132 current names appear more than once (covering 308 of 600 rows); 8 groups even share the same `(name, state, status)`.
- **Former names with suffix abbreviations:** 90 companies have an `old_name`; 35 use `Pvt Ltd` while current names always use `Private Limited` / `Limited`.
- **Former-name / current-name collisions:** 53 of 90 normalized `old_name` values match another company's current name.
- **Punctuation differences:** 20 company names wrap `(India)` in parentheses, creating 7 punctuation-only near-twin pairs (e.g., `Indrayani Packaging (India) Private Limited` vs `Indrayani Packaging India Private Limited`).
- **Entity-type distinctions:** 124 `brand + sector` groups span both `Private Limited` (`PTC`) and `Limited` (`PLC`) variants that must stay distinguishable.
- **Typos, missing letters, transpositions, and spaced CINs:** Queries such as `Sahyadirya`, `Zephryus`, `Vashundhra`, or `u63241 up 2023 ptc 100000` still need accurate matches without flooding unrelated results.

---

## Features

- **Hybrid deterministic search engine** supporting exact CIN/LLPIN, partial CIN, exact registered name, exact former name, core-name/prefix, out-of-order complete-token, substring, and fuzzy matching.
- **Explainable match badges** (`Registration number match`, `Exact name match`, `Matched former name`, `Starts with query`, `Partial name match`, `Similar name match`, `Similar former name match`) — no misleading confidence percentages.
- **Safe match highlighting** that preserves original display casing and punctuation without dynamic regular expressions.
- **Dynamic filters** for **State** (10 states) and **Company status** (`Active`, `Amalgamated`, `Strike Off`, `Under Liquidation`), working independently, together, with search queries, and in browse mode. Includes an `"Unspecified"` fallback so rows with blank filter fields are never silently excluded.
- **Distinguishing result cards** displaying registered name, status badge (text + icon + color), monospace CIN with one-click copy, state, incorporation date, paid-up capital (INR + compact Cr/L), and former name when available.
- **Helpful empty, filter-conflict, loading, error, and long-input states** — including `"Did you mean?"` suggestions only when genuinely close candidates exist, and a 120-character processing cap with calm feedback.
- **Responsive & accessible UI** — skip link, accessible labels, `aria-live` dynamic result counts, visible focus rings, mobile-friendly layout, and Load More pagination (12 per batch).

---

## Technology Stack

- **React 19** with **Vite 6** (JavaScript)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Fuse.js 7** for fuzzy candidate generation
- **Papa Parse 5** for CSV parsing
- **Lucide React** for crisp iconography
- **Vitest 3** for automated unit & search-ranking tests
- **GitHub** + **Vercel** for version control and static deployment

No backend, database, authentication system, or paid API is required because the 600-record dataset (~61 KB) parses and searches in milliseconds client-side.

---

## Installation & Commands

### Prerequisites
- Node.js LTS (tested with `v26.15.1`) and `npm` (tested with `11.21.3`)

### Setup
```bash
npm install
```

### Local Development
```bash
npm run dev
```
Open the URL printed by Vite (by default `http://localhost:5173/`).

### Automated Tests
```bash
npm run test
```
Or watch mode:
```bash
npm run test:watch
```

### Production Build & Preview
```bash
npm run build
npm run preview
```

---

## System Architecture

The search engine is completely decoupled from React so it can be unit-tested, reasoned about, and modified independently of the UI.

```mermaid
flowchart LR
    CSV["public/data/companies.csv\n(600 fictional records)"] --> SVC["companyService.js\nPapa Parse + validation"]
    SVC --> NORM["normalize.js\nDisplay-safe normalization"]
    NORM --> IDX["searchEngine.js\nIndex built once (Exact rules + 2 Fuse indexes)"]
    UI["React UI Components\nHeader / SearchBar / FilterBar / CompanyCard"] <--> HOOK["useCompanySearch.js\nMemoized search, filters & pagination"]
    HOOK --> IDX
```

### Folder Structure

```text
filesure/
├── public/
│   └── data/
│       └── companies.csv          # Fictional 600-company dataset
├── ai-chats/
│   └── README.md                  # Placeholder for manual, unedited chat exports
├── src/
│   ├── components/
│   │   ├── Header.jsx             # Minimal FileSure assessment branding
│   │   ├── SearchBar.jsx          # Search input, clear button, real CSV examples
│   │   ├── FilterBar.jsx          # Dynamic State & Status dropdowns + chip resets
│   │   ├── CompanyCard.jsx        # Card layout, copy CIN, highlights, metadata
│   │   ├── ResultsList.jsx        # Accessible result count, loading/error states
│   │   ├── EmptyState.jsx         # Filter-conflict notice, tips, strict suggestions
│   │   ├── Pagination.jsx         # Load More pagination (12 per batch)
│   │   └── Footer.jsx             # Fictional dataset disclaimer
│   ├── hooks/
│   │   └── useCompanySearch.js    # CSV load, memoized search & pagination reset
│   ├── services/
│   │   ├── companyService.js      # Relative BASE_URL fetch + Papa Parse validation
│   │   └── searchEngine.js        # Hybrid exact/partial/fuzzy engine & ranking
│   ├── utils/
│   │   ├── normalize.js           # Safe normalization & en-IN formatting helpers
│   │   └── highlight.js           # Non-RegExp highlight range splitter
│   ├── tests/
│   │   └── searchEngine.test.js   # 31 Vitest tests using real CSV records
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── index.html
├── vite.config.js                 # Includes Vitest config
├── package.json
├── .gitignore
└── README.md
```

---

## Search Normalization & Ranking Strategy

### Normalization (`src/utils/normalize.js`)
Original CSV display fields are **never modified**. Searchable representations are generated separately when building the index:

- **Whitespace-only lowercase (`normalizeWhitespace`)**: keeps punctuation so exact `(India)` typing breaks ties in favor of the parenthesized record.
- **Name normalization (`normalizeName`)**: lowercases, turns punctuation into spaces, expands `Pvt Ltd` / `Pvt Limited` / `Private Ltd` → `private limited`, standalone `Pvt` → `private`, standalone `Ltd` → `limited`, and `L L P` → `llp`. **`Private Limited` is never collapsed into `Limited`**, and `India` is preserved so legal variants remain distinct.
- **Core name extraction (`extractCoreName` / `extractBrandSectorCore`)**: strips trailing legal suffixes (and optional trailing `india` for fuzzy candidate matching only) so generic words do not dilute fuzzy similarity scores.
- **Registration number normalization (`normalizeCompanyNumber`)**: uppercases and removes spaces, hyphens, and underscores.

### Tiered Ranking (`SCORE_TIERS` in `src/services/searchEngine.js`)

| Tier | Match Type | Score Range | Badge |
| --- | --- | --- | --- |
| 1 | Exact registration number (`company_number`) | `1000` | `Registration number match` |
| 2 | Partial CIN prefix / substring (CIN-like query, len ≥ 4, contains digits) | `890–920` | `Registration number match` |
| 3 | Exact registered `name` (punctuation-exact `850`, normalized `840`) | `840–850` | `Exact name match` |
| 4 | Exact former `old_name` (punctuation-exact `800`, normalized `790`) | `790–800` | `Matched former name` |
| 5 | Core-name exact / strong prefix (len ≥ 1) | `680–765` | `Exact name match` / `Starts with query` / `Matched former name` |
| 6 | Complete-token (word-order independent) / substring match (len ≥ 3) | `530–640` | `Partial name match` / `Matched former name` |
| 7 | Fuzzy match (Fuse.js candidates + Damerau-Levenshtein check, core len ≥ 4) | `200–450` | `Similar name match` / `Similar former name match` |

**Key guardrails:**
- **Exact former-name > fuzzy current-name:** Tier 4 (`790–800`) strictly outranks Tier 7 (`200–450`).
- **Exact current-name > exact former-name:** Searching `Udayan Healthcare Limited` shows current holders (`850`) ahead of `Vasundhra Packaging Limited` (`800`, formerly `Udayan Healthcare Limited`).
- **Short queries (1–2 chars):** Fuzzy and mid-word substring matching are disabled; only prefix matches are returned.
- **Generic suffixes alone:** Searching `Xyzzzzq Private Limited` returns `0` results instead of hundreds.
- **Invalid CIN queries:** Queries that look like CINs (digits + alphanumeric, no multi-word phrase) never fall back to fuzzy name matching.
- **Deterministic tie-breaking:** `score desc` → `name asc` → `Active` first → `company_number asc`.

### Why Two Separate Fuse.js Indexes + Damerau-Levenshtein Validation?
During Stage 4 Vitest testing against real dataset typos, two genuine Fuse.js issues were caught and fixed:
1. **Weighted-key score dilution:** Using a single Fuse index with `brandSectorCore` (`0.65`) and `oldBrandSectorCore` (`0.35`) caused empty `old_name` fields to penalize current-name matches (so `Vashundhra` failed to return results). Splitting into separate `nameFuse` and `oldNameFuse` indexes eliminated that penalty.
2. **Transposition scoring:** Fuse.js Bitap counts adjacent letter swaps (e.g., `Zephryus` → `Zephyrus`, `Sahyadirya` → `Sahyadriya`) as 2 edits rather than 1. Validating Fuse candidates with Damerau-Levenshtein distance (`maxAllowedEdits`: `0` for len ≤ 3, `1` for len 4–7, `2` for len ≥ 8) catches real single-char mistakes, missing letters, and transpositions while rejecting unrelated multi-word matches (e.g., `Everline Foods Pvt Ltd` returns **only** the 1 true former-name match).

---

## Verified Test & Build Results

- **Vitest (`npm run test`):** **31 / 31 passed** (`src/tests/searchEngine.test.js`, 1.37s total duration).
  - Covers exact name, exact/spaced CIN, former name, partial name, single-char typos, transpositions, missing chars, case insensitivity, extra whitespace, suffix variations, near-twins & `(India)` punctuation, state/status/combined/search filters, empty & whitespace inputs, no-results & invalid CINs, 500+ char long query, missing optional fields, special chars in search & highlight, tier ranking order, filter resets, and short-query precision.
- **Production build (`npm run build`):** Succeeded (`vite v6.4.6`, 4.61s) with `dist/data/companies.csv` verified at `61,117` bytes.
- **Browser QA (desktop `1280×800` & mobile `375×812`):** Passed all 11 checks with **0 console errors** and no horizontal overflow (`html`/`body` width `360px` inside `375px` mobile viewport minus scrollbar; cards cleanly contained inside `344px`). Verified CIN lookup & copy confirmation, former-name matching, typo matching, near-twin ranking order, State/Status/combined/reset filters, filter-conflict empty state, no-results state, 234-char long-input truncation notice, and keyboard Tab navigation.
- **Visual QA fix applied:** Caught during mobile screenshot inspection that searching a former name (`Everline Foods Pvt Ltd`) highlighted `Private Limited` inside the unrelated current name (`Quillon Agro India Private Limited`); restricted name highlighting to `matchedField === 'name'` so only the matched former name highlights. Also enlarged mobile touch targets on `Copy` buttons and example chips.

---

## Technical Decisions & Trade-offs

- **Client-side indexing vs. backend search:** With 600 records (~61 KB), in-browser indexing is instantaneous, free to host, and easy to explain. For millions of live MCA records, search would move to a dedicated server index (e.g., PostgreSQL full-text/trigram, Typesense, or OpenSearch).
- **Load More pagination vs. numbered pages:** Simple, mobile-friendly, and keeps total match counts clear without cluttering small screens.
- **Rule-based tiers + Fuse.js vs. pure Fuse.js:** Pure Fuse.js can let approximate current-name matches outrank exact former-name or CIN matches. Explicit tier bands guarantee deterministic, legally sensible ranking.

---

## Known Limitations

- The provided dataset contains only `U` (Unlisted) 21-char CIN companies — no real LLPs or LLPINs are present, though normalization handles `LLP` formatting.
- Fuzzy matching uses edit-distance validation on individual words, so phonetic Indian spelling variants (e.g., `ph` ↔ `f` or `v` ↔ `w`) are not yet modeled.
- No server-side persistence, live MCA API sync, directors, or financial filing details exist because those fields are not in the dataset.
- In `package.json`, `npm install` reported 3 audit findings in transitive dev/tooling packages; review with `npm audit` before upgrading if desired (no breaking changes were forced).

---

## Deployment Instructions (GitHub + Vercel)

1. **Initialize Git and push to a public GitHub repository:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: FileSure intelligent company search"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Deploy on Vercel (free tier):**
   - Go to https://vercel.com/new and import your GitHub repository.
   - Framework Preset: **Vite** (auto-detected).
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Click **Deploy**.
   - Confirm `https://<your-vercel-url>/data/companies.csv` loads with HTTP 200 and search works directly in the live site.
3. **Add original AI chats manually:** Place your unedited conversation exports inside `ai-chats/` before submitting.

*(No public Vercel URL has been deployed or verified yet from this local environment.)*

---

## Dataset Attribution

The `public/data/companies.csv` file (600 rows, 7 columns) was provided as part of the FileSure internship assessment and contains entirely fictional company records.
