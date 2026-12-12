# bon-examen — AI Context File
_Last synced: 2026-12-12 @ b94633e_

## 1. What This Is (Plain English)
- **In one sentence:** a web page where a doctor ticks lab tests (or types "nfs", "crp"…) and prints a clean "bon d'examens paracliniques" (lab request form) for a patient, on A5 by default (A4 if needed).
- **The core idea:** two things. (1) Generate and print a bon d'examens fast. (2) Offer ready-made **bilans types** that follow current recommendations, so one key press gives the right exams for a situation (diabetes check-up, HTA work-up…). Recommendations change, so the bilans types are meant to be **reviewed and updated** over time, not written once.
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

## 3b. Medical References
- **[recomedicales.fr](https://recomedicales.fr/)**: reference site the user picked for medical recommendations. Use it as the first place to check when adding or changing a bilan type (`RECO`, `PRESETS`, `CS_PRESETS`) or the clinical phrases (`RC_CHIPS`). **Check it for updates:** when a recommendation there changes, the matching `RECO` entry must be updated (items, options, note). Each `RECO` entry keeps its source in `src`. Current RECO texts come from the user's copies of: "Bilan biologique annuel du diabétique", "Bilan initial de l'hypertension artérielle", "Bilan d'une dyslipidémie", "bilan diabète type 1" (2026-12). The `src` URLs for DT1/DT2/HTA were guessed from the site's URL pattern and not verified (the site returns 403 to fetches). _Content not yet verified by an AI_: the site refused automated fetching (HTTP 403) on 2026-12-12, so read it in a browser or ask the user for the relevant page.
- **[CISP-2 on RecoMédicales](https://recomedicales.fr/cabinet/cisp-2/)**: Classification internationale des soins primaires (French ICPC-2), the coding system built for general practice / primary care. It's a better fit than CIM-11 for a centre de santé: reasons for visit, symptoms and diagnoses in ~700 codes. The user has a CSV export: columns `Code`, `Libellé`, `Synonyme`, 2,590 rows, 686 codes in chapters A B D F H K L N P R S T U W X Y Z (e.g. `A03` Fièvre, synonym "Pyrexie"). One row per synonym, so the same code repeats. **Not in the repo:** CISP-2 is © WONCA, the export states no licence, and this repo is public. Get the user's OK (and check the licence) before committing it or bundling it into the app. Likely use: a CISP-2 picker that fills "Renseignements cliniques".
- `docs/cim11/`: WHO CIM-11 / ICD-11 PDFs (see §4).

## 4. Code Map (The Important Files Only)
- `index.html` — home page; pick Centre de santé (`1`) or CHU (`2`); remembers last choice in `localStorage['demexam.last']`.
- `centre-de-sante.html` / `chu.html` — thin shells: `<body data-mode="cs|chu">` + script tags. **Start here, then open `assets/app.js`.**
- `assets/app.js` — the whole app (one IIFE). It injects the UI markup, handles search/ranking, keyboard shortcuts, presets, draft restore, print sheet (`buildSheet`) and text copy (`asText`).
- `assets/app.css` — UI styles + the `@media print` A4 sheet styles (`.sh-*` classes).
- `assets/data/catalogue.js` — `CAT` (529 exams: category → group → items, from the ERP Esculape catalogue) and `PRESETS` (bilans types as `[group, label]` pairs).
- `assets/data/logos.js` — MSPS logos, all B&W: `LOGO.embleme` (1, emblem alone), `LOGO.msps_v` (2, vertical), `LOGO.msps` (3, horizontal, **default**), plus `LOGO.bandeau` (ministry banner with coat of arms). Picked via the thumbnail picker in settings (`#logoPick` → `s_logo`).
- `assets/data/territoires.js` — `TERR`: 75 préfectures/provinces → region index + main towns. Powers the "Ville du centre de santé" setting (fills région, délégation, "Fait à"). CS only. Region index = order of `REGIONS`; unknown city → manual fields stay editable.
- `assets/data/regions.js` — `REGIONS` (12 Directions Régionales banners, 2.4 MB base64). Loaded **only** by `centre-de-sante.html`.
- `docs/preview.png` — real screenshot used in the README.
- `docs/cim11/` — WHO CIM-11/ICD-11 MMS PDFs (fr, en) + reference guide, CC BY-ND 3.0 IGO. Kept on purpose, not used by the app yet. ~27 MB; don't delete as "unused".

## 5. Rules For Editing This Code
- Zero dependencies, zero build step. It must keep working by double-clicking the HTML file, offline. No `fetch()`, no ES modules (`type="module"` breaks on `file://`), no CDN.
- Data files are classic scripts declaring top-level `const` (shared global scope). Keep the load order: `catalogue.js` → `logos.js` → (`regions.js`) → `app.js`.
- All user text goes through `esc()` before touching `innerHTML` (`assets/app.js`).
- UI language is French. Exam labels are copied verbatim from the catalogue (typos included, e.g. "enztmatique"); don't "fix" them, because presets match labels exactly.
- Keyboard shortcuts for digits use `e.code` (`Digit1`/`Numpad1`), never `e.key`: users are on AZERTY keyboards where `1` needs Shift.
- Shared logic goes in `app.js`, branched on `CS`/`MODE`. Never fork the code per page again (the originals were two 99 % identical files).
- Print target: **A5 first, A4 second**, black and white. Desktop-first layout (1280×720 → 1920×1080); the mobile breakpoint is only a fallback.

## 6. Fragile Bits & Landmines
- **Item IDs are positional** (`ci.gi.ii` = category/group/item index, `assets/app.js` ITEMS). Saved user presets, usage counts and the draft store these IDs. Reordering or inserting exams in `catalogue.js` silently remaps people's saved bilans. Append at the end of a group, or write a migration.
- **Presets resolve by exact `[group, label]` text** (`resolve()`). A renamed label drops that exam from the bilan without any error. Check counts after editing (the side-panel button tooltip lists the resolved exams).
- **Duplicate labels exist on purpose** (e.g. "Glycémie T0" in both O'Sullivan and HGPO, "pH" in gazométrie and bandelettes, group "Sérologie de la Rubéole" appears twice). That's why search results show `Catégorie › Groupe`.
- **Two ways to use the paper** (designed from the end-user's view): (1) type on the PC and print. Empty patient fields print as dotted lines (`.pf .dots`, 7.5 mm tall rows for handwriting), and Sexe prints as ☐ M ☐ F boxes. (2) **Bon vierge** (`V`, `printPad()`, `PAD` flag): header + blank fields + a checklist with boxes to tick by hand: `PADLIST` (common exams) or the current selection. It uses short names (`SHORT` map, pad only) and 3 columns so it fits one A5 page. Don't add exams to `PADLIST` without re-checking the A5 fit. The date is printed **once** ("Fait à …, le …"), not in the header.
- **2 pages per print (default):** `buildSheet()` = page 1 (the patient's bon, `sheetHTML()`) + page 2 (the blank checklist, `PAD` + `PAD_COMMON` so it always lists the common exams, never the patient's selection). Each page is a `.pg` flex column (`.pg+.pg{break-before:page}`). Setting `s_extra`: `on` (bon vierge), `blank` (empty `.pg.blank` page), `off` (1 page); `extraPage()` returns `true` / `'blank'` / `false`. `V` prints the blank form alone. `fits()` checks every `.pg`.
- **Sheet layout:** French admin text left, MSPS logo right, date under the rule; cachet box bottom-centre. The bottom pin works because `#sheet` is a flex column with `min-height` a few mm under the printable height (`#sheet.a4/.a5` in app.css) and `.sh-foot{margin-top:auto}`. Push min-height to the full page height and Chrome adds a blank 2nd page. `.measuring` resets min-height to 0 so the fit check still measures real content.
- **Header logo:** user wants the MSPS logo, not the Morocco coat of arms. `logo_v` in localStorage forces a one-time switch of saved `s_logo` to `msps` (`assets/app.js`, before `SETS`). Bump it only for another forced default change. No "Médecin prescripteur" on the sheet (the stamp covers it); `s_med` was removed on purpose.
- **localStorage keys** are `demexam.<cs|chu>.<key>` (`presets`, `usage`, `draft`, `s_*` settings). Same prefix as the original single-file tool, so users keep their saved presets. Don't rename.
- **Printing:** `beforeprint` rebuilds `#sheet` so the browser menu's Print also works. `Ctrl+P` / `Ctrl+Enter` are intercepted in `app.js`. The `@page` size comes from a `<style>` injected by `setPage()` (`assets/app.js`), not from app.css.
- **A5 → A4 fit check:** `fits()` renders `#sheet` off-screen (`.measuring`) at the printable width and compares heights in mm→px. That's why the `.sh-*` sheet styles live **outside** `@media print` and use only mm/pt sizes, and why header images have fixed mm heights (an image that hasn't loaded yet would otherwise measure 0). Moving those styles back into `@media print` silently breaks the check. `#sheet.a5` overrides scale everything to ~80 %.
- **Sheet exam list:** within a category, single exams print before headed groups (`sheetHTML()`). Otherwise a lone exam printed after a group heading reads as part of that group (e.g. RAC under "Bilan Hépatique").
- **Views** (`VIEW`, stored as `view`, body class `v-simple|v-assist|v-full`, key `M`): Simple = `SIMPLE` list (CS: `COMMON`; CHU: top-36 exams by `POP`) **and nothing else**: user's rule is "only exams change, no bilan type, no patient data, patient written by hand". `HAND()` = simple view: patient block `.patblk` hidden (note `.handnote` instead), `sheetHTML()` prints patient fields/RC blank with dotted lines + URGENT box (date = today, "Autres examens" kept), presets disabled (digits, Alt+digits, search rows), keys N/R/D/U refused, Copier omits patient. Typed patient data is kept, just not printed, and reappears in the other views. Assisté (default) = steps + bilan cards (`assistHTML`, cards are `.it` rows of type preset so clicks/digits reuse `activate`), Complet = the old full catalogue. Only the browse view of `render()` changes; search results are the same in all views.
- **Print preview** (`#dPrev`, setting `s_prev`): `openPreview()` **moves the real `#sheet` element** into the dialog (`#pvZoom`, CSS `zoom` to fit) so the preview is the exact print DOM/CSS. `closePreview()` must move it back to `<body>` before `window.print()` (print CSS hides dialogs). `renderFmt()` skips while `pv` is set, because `fits()` rebuilds `#sheet`. No real PDF file is generated (would need a library); the browser's "Enregistrer au format PDF" does it.
- **Order panel** (`aside.order`) doesn't scroll; only `.sel` flexes and scrolls, so "Autres examens" + Imprimer stay visible at 1366×768. Check that size after adding fields.
- **Search ranking** (`score()`): alias exact match 100 > label prefix 60 > word prefix 40 > substring 20 > group 12/5, plus a popularity prior (`POP`: in presets/common list, capped at 15) and the user's own usage. Tuned so "glyc" → Glycémie à jeûn, "nfs" → NFS. Re-check those after touching weights.
- `regions.js` is huge; never load it in `chu.html` and never inline it into `app.js`.
- **Recommendation bilans (`RECO` in `app.js`):** `{name, replaces, src, note, items, opt, autres, rc}`. `replaces` swaps out the catalogue preset of that name (Diabète → 'Suivi du diabète', HTA → 'Suivi HTA', Dyslipidémie → 'Bilan lipidique'; the `order` list uses the new names). `opt` boxes can be pre-ticked with `on: true`. Applying one opens dialog `#dPre`: digits toggle the boxes (order: `autres` (on), `opt` (off unless `on: true`), then rc), Enter adds. Text-only options (`text`, no `items`) go to "Autres examens"; resolve them with `resolve(o.items || [])`. Exams missing from the catalogue (rénine/aldostérone, ECG, ETT, fond d'œil) are written as "Autres examens" lines, never added to `CAT`. Platelets come with NFS; catalogue label says "MDRD", the reco says CKD-EPI (the lab computes it). Content follows the user's RecoMédicales texts verbatim; don't paraphrase the medical logic.
- **Undecided, don't add yet:** a sheet footer with the prescriber's phone number and the centre's address/location. The user hasn't decided; the cachet currently carries that information. Ask before adding it.
- **Skip on cleanup passes:** `ALIAS`, `COMMON`, `CS_PRESETS` in `app.js` look like clutter but are the primary-care tuning.

## 7. Current State
- **Last shipped:** Simple view = exams only, patient handwritten. Before: 3 views (Simple / Assisté / Complet, `M`), print preview before printing, page 2 option "vide". Before: recommendation-based bilans ("Diabète type 2 : bilan annuel", "HTA : bilan initial", "Dyslipidémie : bilan", "Diabète type 1 : suivi") with a condition dialog. Before: every print = 2 pages (bon + bon vierge), switchable in settings. Before: end-user pass: bon vierge à cocher (`V`), hand-fillable patient block, single date, no confirmation on `X` after printing (`printedSnap`), lowercase name auto-capitalised. Before: city → délégation auto-fill (CS), RC quick-phrase chips + dotted writing lines on the sheet, cachet bottom-centre, header French left / logo right. Before: MSPS logo header by default (coat of arms only as an option), taller "Renseignements cliniques" box, prescriber line removed. Before: A5 default print (`F` toggles, Ctrl+Shift+Enter = other format once, auto-fallback to A4), PC layout tuned for 1280–1920 px, CIM-11 PDFs stored in `docs/cim11/`. Before that: home page + merged CS/CHU app, keyboard-driven (search ↑↓/Enter, Shift+Enter, Alt+1..9 bilans, Ctrl+Z undo, Backspace removes last, free text → "Autres examens"), draft auto-restore, CS-specific bilans (prénatal, HTA, tuberculose) and "Examens courants" block. App header logo removed; the printed header logos are unchanged.
- **Working on now:** converting more bilans types from RecoMédicales texts the user pastes, same `RECO` format.
- **Next up:** 1) review the `RECO` bilans against recomedicales.fr when its recommendations change, and add more (CKD follow-up, prénatal, thyroid…); 2) get field feedback from centre de santé users on the shortcuts; 3) maybe use the CIM-11 PDFs for diagnosis coding in "Renseignements cliniques" (needs extracting codes; license forbids adaptations, check before redistributing derived data); 4) optional history of printed bons.

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
