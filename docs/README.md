# Election Watch — Professional Documentation Set

This directory contains the formal documentation packages for Election Watch, suitable for academic assessment, institutional review, and software handover.

## Packages

| ID | Folder | Document |
|----|--------|----------|
| EW-SRS-01 | `01-requirements/` | Software Requirements Specification |
| EW-SDD-02 | `02-system-design/` | Software Design and Architecture |
| EW-SEC-03 | `03-security-and-integrity/` | Security and Election Integrity Report |
| EW-QA-04 | `04-testing-and-qa/` | Testing and Quality Assurance Report |
| EW-UM-05 | `05-user-manuals/` | Comprehensive User Manual |
| EW-OPS-06 | `06-deployment-and-maintenance/` | Deployment and Maintenance Guide |
| EW-HO-07 | `07-project-handover/` | Project Completion and Handover Report |
| EW-MSA-08 | `08-maintenance-agreement/` | Maintenance and Support Agreement (**DRAFT**) |
| EW-LEG-09 | `09-legal-and-privacy/` | Privacy and Legal Documentation (**DRAFT**) |

Compiled PDFs (when built) are copied to `pdf/`.

## Accuracy rules

- Content is derived from the repository (`app/`, `backend/`, `shared/`, `web/`).
- Features are labelled Implemented / Partial / Planned.
- No fabricated test metrics or security certifications.
- Legal documents remain drafts until counsel approval.
- Secrets and real student data are excluded.

## Build PDFs

Requires [MiKTeX](https://miktex.org/) with `xelatex`.

```powershell
cd docs\scripts
.\build-pdfs.ps1
```

Or from repo root:

```powershell
powershell -ExecutionPolicy Bypass -File docs\scripts\build-pdfs.ps1
```

First compile may auto-install LaTeX packages.

## Progress

See [`DOCUMENTATION_PROGRESS.md`](DOCUMENTATION_PROGRESS.md).

## Legacy notes

Older files kept for reference (may conflict with current code):

- `API.md`
- `architecture-hardening.md`
- `utg-iec-proposal.tex`
