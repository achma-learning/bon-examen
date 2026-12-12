# bon-examen

> Tick lab tests (or type "nfs", "crp", "ecbu"), hit Ctrl+Enter, and print a clean A5 (or A4) *bon d'examens paracliniques* for a Moroccan centre de santé or CHU.

**Quick start:** 1. Download or clone the repo · 2. Open `index.html` in your browser · 3. Press `1`, type an exam, press `Ctrl+Enter` to print.

![Searching "glyc" in centre de santé mode, with the prenatal bilan already added](./docs/preview.png)

## What it is

A lab request form you fill in with your keyboard. Search the 529 exams of the ERP Esculape catalogue, add a whole "bilan type" in one keystroke, and print a black-and-white sheet with the MSPS logo and your centre's header. It prints on **A5** (half a sheet) by default and switches to A4 by itself when the list is too long for one A5 page.

It's built for doctors in *centres de santé* first: common primary-care exams are listed on top, and there are ready-made bilans for prenatal care, HTA follow-up and tuberculosis. A CHU/hospital mode adds file number, bed and sampling time.

It's laid out for clinic PCs (1280×720 up to 1920×1080), not phones.

The unusual part: **no install, no server, no internet.** You open the HTML file and it works, even offline on an old clinic PC. Nothing leaves the computer.

## Install & run

```bash
git clone https://github.com/achma-learning/bon-examen.git
```

Then open `bon-examen/index.html` in Chrome, Edge or Firefox (double-click is fine).

Optional, to serve it on your local network:

```bash
cd bon-examen && python3 -m http.server 8000
```

Then go to http://localhost:8000. Any static host (GitHub Pages, a USB stick) works the same way.

## Usage

Three views, switched with the buttons at the top or `M`:
- **Simple**: only the exams, to tick. No bilans types, no patient fields: name, age, CIN, clinical notes and URGENT are written by hand on the printed bon.
- **Assisté** (default): the bilans types as cards, in 3 steps (patient → bilan type → print). The RecoMédicales bilans ask for the context (HTA, treatment…) before adding.
- **Complet**: the whole catalogue (529 exams) with categories.

A typical prenatal visit, without touching the mouse:

1. On the home page press `1` (Centre de santé). The cursor is already in **Nom**.
2. Type the name, `Enter`, the age, `Enter`, `F`, `Enter`, the CIN, `Enter`, the clinical notes, `Enter`. You land in the search box.
3. Press `Alt+1` to add the **Bilan prénatal** (12 exams).
4. Type `tsh` + `Enter` to add one more. Type `echo obstetricale` + `Enter`: it isn't a lab test, so it goes to "Autres examens".
5. `Ctrl+Enter` shows a **preview** of the real pages; `Enter` prints (`F` switches A5/A4, `Échap` goes back). By default you get 2 pages: the patient's bon and an empty bon for the next one. In `,` settings, page 2 can also be a blank sheet or nothing, and the preview can be turned off. To get a PDF, pick « Enregistrer au format PDF » as the printer. `X` starts the next patient.

Printing tip: put A5 paper in the printer (or a tray set to A5). The page size is set by the tool, so Chrome/Edge pick A5 in the print dialog on their own. `F` switches the default to A4, and `Ctrl+Shift+Enter` prints once in the other format.

No PC in the consultation room? Press `V` to print a **bon vierge**: the header with empty dotted fields and a checklist of the common exams (NFS, CRP, ECBU, sérologies…) to tick by pen. It fits on one A5 sheet, so you can print a stack in advance.

Handy keys: `/` search · `↑↓` move · `Shift+Enter` add and keep searching · `Backspace` (empty search) removes the last exam · `Ctrl+Z` undo · `U` urgent · `,` header settings · `?` every shortcut.

The first time, press `,` and type your centre's **city**: the région, the délégation (préfecture/province) and "Fait à" fill themselves in. If your town isn't in the list, fill those two fields in by hand just below. Then type the centre's name. The doctor's name isn't printed: your stamp (*cachet*) in the signature box covers it. It's saved on that computer, along with your own bilans (`B` saves the current selection). If the page is closed by accident, the request in progress comes back.

## Why I built this

Writing lab requests by hand, patient after patient, is slow and the result is hard to read at the lab. I wanted something faster than a pen that still prints the official-looking sheet the lab expects, and that runs on any clinic computer without asking IT for anything.

## License

MIT — see [`LICENSE`](./LICENSE). The bundled Inter font is under the SIL Open Font License ([`assets/fonts/LICENSE-Inter.txt`](./assets/fonts/LICENSE-Inter.txt)).

## See also

- [`CONTEXT.md`](./CONTEXT.md) — for AI assistants joining the project
- [`docs/cim11/`](./docs/cim11/) — WHO CIM-11 / ICD-11 reference PDFs (fr + en), kept for future diagnosis coding
