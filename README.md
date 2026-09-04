# T3/T4 Remote Lounge – Samples Register

A clean GitHub Pages-ready samples register for the Q Design & Construct T3/T4 Remote Lounge project.

## IMPORTANT — upload these files exactly as supplied

This package is deliberately **flat**. Every website file belongs in the **root of the repository**:

- `index.html`
- `styles.css`
- `app.js`
- `samples.json`
- `favicon.svg`
- `.nojekyll`
- `README.md`
- `Remote_Lounge_Samples_Register.xlsx`

Do **not** rename, move or put these files into folders.

## Features

- 205 specification-backed sample requirements.
- Sidebar views for All / Outstanding / Submitted / Approved / With Photos.
- Search and filters by discipline, package, status and priority.
- Table and card views.
- Full sample detail drawer.
- Exact source document, clause, PDF page and requirement.
- Editable status, subcontractor, dates, Aconex reference and comments.
- Photo attachment from desktop or phone.
- CSV export.
- Mobile responsive.
- No framework, build process or dependencies.

## GitHub Pages setup

After uploading the files and committing them:

1. Open **Settings**.
2. Open **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Branch: **main**.
5. Folder: **/(root)**.
6. Click **Save**.

The project site URL format is:

`https://YOUR-GITHUB-USERNAME.github.io/remote-lounge-samples-register/`

### Private repository note

GitHub Pages is available from public repositories on GitHub Free. GitHub documents Pages support for public and private repositories on GitHub Pro/Team/Enterprise plans. If Pages is unavailable while the repository is private, check your GitHub plan before changing repository visibility.

## How edits and photo uploads work in this GitHub-only edition

GitHub Pages is static hosting, so browser-side edits cannot securely write back to the GitHub repository.

This edition therefore stores:
- status/date/subcontractor/comment changes in **browser localStorage**;
- attached photos in **browser IndexedDB**.

That means the website behaves like an editable app on the device where you use it, but those changes are not shared to another computer or user.

The original 205-item specification dataset remains in `samples.json`. The Excel source register is included as `Remote_Lounge_Samples_Register.xlsx`.

If shared multi-user updates are required later, the same frontend can be connected to Supabase or another backend without rebuilding the register UI.
