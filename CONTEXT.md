# bon-examen — AI Context File
_Last synced: 2026-12-12 @ b40c8b8_

## 1. What This Is (Plain English)
- **In one sentence:** a web page where a doctor ticks lab tests (or types "nfs", "crp"…) and prints a clean A4 "bon d'examens paracliniques" (lab request form) for a patient.
- **Why it exists:** writing lab requests by hand in Moroccan public health facilities is slow and messy; this gives a fast, legible, official-looking sheet in a few keystrokes.
- **Who uses it:** doctors in Moroccan *centres de santé* (primary care) first, CHU/hospital services second. Medical paperwork → be careful with exam names and the print layout.
- **Vibe:** polished personal tool, production-adjacent (used on real patients' paperwork), no backend.

## 2. How To Run It
- **Setup once:** nothing. No install, no build, no dependencies.
- **Run dev:** open `index.html` in a browser (double-click works, `file://` is supported). Optional: `python3 -m http.server` in the repo root, then open http://localhost:8000.
- **Build / deploy:** none. Any static host works (e.g. GitHub Pages); copy the folder as-is. _Not yet figured out_ whether it is actually deployed somewhere.
- **Required env vars:** none.

## 3. Tech Stack
- **Language + runtime:** plain HTML + CSS + vanilla JavaScript (ES2020: `??=`, optional chaining), runs in any modern browser. No Node, no bundler.
- **Framework / key libraries:** none. Font: Inter variable (latin subset, OFL) shipped in `assets/fonts/`.
- **What kind of project:** static, offline-first single-page web app with two entry pages.
- **External services:** none. Nothing is sent over the network; everything is stored in `localStorage` on the user's machine.

## 4. Code Map (The Important Files Only)
- `index.html` — home page; pick Centre de santé (`1`) or CHU (`2`); remembers last choice in `localStorage['demexam.last']`.
- `centre-de-sante.html` / `chu.html` — thin shells: `<body data-mode="cs|chu">` + script tags. **Start here, then open `assets/app.js`.**
- `assets/app.js` — the whole app (one IIFE). It injects the UI markup, handles search/ranking, keyboard shortcuts, presets, draft restore, print sheet (`buildSheet`) and text copy (`asText`).
- `assets/app.css` — UI styles + the `@media print` A4 sheet styles (`.sh-*` classes).
- `assets/data/catalogue.js` — `CAT` (529 exams: category → group → items, from the ERP Esculape catalogue) and `PRESETS` (bilans types as `[group, label]` pairs).
- `assets/data/logos.js` — `LOGO.embleme`, `LOGO.bandeau` (base64 PNG, B&W) for the printed header.
- `assets/data/regions.js` — `REGIONS` (12 Directions Régionales banners, 2.4 MB base64). Loaded **only** by `centre-de-sante.html`.
- `docs/preview.png` — real screenshot used in the README.

## 5. Rules For Editing This Code
- Zero dependencies, zero build step. It must keep working by double-clicking the HTML file, offline. No `fetch()`, no ES modules (`type="module"` breaks on `file://`), no CDN.
- Data files are classic scripts declaring top-level `const` (shared global scope). Keep the load order: `catalogue.js` → `logos.js` → (`regions.js`) → `app.js`.
- All user text goes through `esc()` before touching `innerHTML` (`assets/app.js`).
- UI language is French. Exam labels are copied verbatim from the catalogue (typos included, e.g. "enztmatique"); don't "fix" them, because presets match labels exactly.
- Keyboard shortcuts for digits use `e.code` (`Digit1`/`Numpad1`), never `e.key`: users are on AZERTY keyboards where `1` needs Shift.
- Shared logic goes in `app.js`, branched on `CS`/`MODE`. Never fork the code per page again (the originals were two 99 % identical files).
- Keep the print sheet on one A4 page, black and white.

## 6. Fragile Bits & Landmines
- **Item IDs are positional** (`ci.gi.ii` = category/group/item index, `assets/app.js` ITEMS). Saved user presets, usage counts and the draft store these IDs. Reordering or inserting exams in `catalogue.js` silently remaps people's saved bilans. Append at the end of a group, or write a migration.
- **Presets resolve by exact `[group, label]` text** (`resolve()`). A renamed label drops that exam from the bilan without any error. Check counts after editing (the side-panel button tooltip lists the resolved exams).
- **Duplicate labels exist on purpose** (e.g. "Glycémie T0" in both O'Sullivan and HGPO, "pH" in gazométrie and bandelettes, group "Sérologie de la Rubéole" appears twice). That's why search results show `Catégorie › Groupe`.
- **localStorage keys** are `demexam.<cs|chu>.<key>` (`presets`, `usage`, `draft`, `s_*` settings). Same prefix as the original single-file tool, so users keep their saved presets. Don't rename.
- **Printing:** `beforeprint` rebuilds `#sheet` so Ctrl+P from the browser menu also works. `Ctrl+P` / `Ctrl+Enter` are intercepted in `app.js`.
- **Search ranking** (`score()`): alias exact match 100 > label prefix 60 > word prefix 40 > substring 20 > group 12/5, plus a popularity prior (`POP`: in presets/common list, capped at 15) and the user's own usage. Tuned so "glyc" → Glycémie à jeûn, "nfs" → NFS. Re-check those after touching weights.
- `regions.js` is huge; never load it in `chu.html` and never inline it into `app.js`.
- **Skip on cleanup passes:** `ALIAS`, `COMMON`, `CS_PRESETS` in `app.js` look like clutter but are the primary-care tuning.

## 7. Current State
- **Last shipped:** home page + merged CS/CHU app, keyboard-driven (search ↑↓/Enter, Shift+Enter, Alt+1..9 bilans, Ctrl+Z undo, Backspace removes last, free text → "Autres examens"), draft auto-restore, CS-specific bilans (prénatal, HTA, tuberculose) and "Examens courants" block. App header logo removed; the printed header logos are unchanged.
- **Working on now:** _Not yet figured out_. The user uploaded ICD-11 MMS PDFs (fr/en) with no instructions yet; maybe for diagnosis coding in "Renseignements cliniques".
- **Next up:** 1) get field feedback from centre de santé users on the shortcuts; 2) decide what to do with ICD-11 (CIM-11) data; 3) optional history of printed bons.

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
