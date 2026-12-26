# Canonical Upwork-Safe CV

Use exactly this PDF for every Upwork proposal that supports attachments (updated 2026-12-22 at Yousuf's explicit instruction; old Aug 2026 Upwork-safe copies deleted):

- Canonical asset: `C:\Users\User\.codex\skills\upwork-application-pipeline\assets\Yousuf-Zaman-Upwork-Safe-CV.pdf`
- Source twin in Career Pack: `E:\Documents\ChatGPT\Job Apply\Professional Experience Pack\Yousuf-Zaman-Upwork-Safe-CV-Updated-2026-12.pdf`
- Required upload filename: `Yousuf-Zaman-Upwork-Safe-CV-Updated-2026-12.pdf` (or `Yousuf-Zaman-Upwork-Safe-CV.pdf` from the canonical asset — both are byte-identical)
- SHA-256: `440F06CD0B845E7ED24290A251378823AAC12975B71E336D728759B9C72017B1`
- Size: 602,114 bytes
- Pages: 2 (A4)
- Companion Real CV (for non-Upwork use whenever Yousuf asks for his CV): `E:\Documents\ChatGPT\Job Apply\Professional Experience Pack\Md-Yousuf-Zaman-CV-Updated-2026-12.pdf` (SHA-256 `3D64E3D9B34E58BA3210D975105EC7F2AE95373D732B3AD2CAFBE462B202FB6F`)

This is Yousuf's updated Enhancv-style two-page CV (Rubik + Inter, embedded headshot, crisp icons, `"nearly 3 years"`, OrangeBD + Bdjobs + Itransition experience bullets, B.Sc. CGPA 3.77 + HSC/SSC, modernized `Node.js/NestJS/Express/PostgreSQL/Prisma` skills, honest production-vs-independent-showcase separation, `https://heyhomex-staging-web.vercel.app`, zero 404 repos, and restored Interests) with strict Upwork-safety redactions. It contains **zero** phone, email, LinkedIn, personal portfolio URL, street address, or NID — keeping only `https://github.com/Yousuf59zaman`, `Dhaka, Bangladesh (UTC+6)`, and verified zero-contact work-evidence demo/product links.

## Required attachment behavior

1. Never use any older Aug/Jul 2026 Upwork-safe CV copy or any contact-bearing Real CV on Upwork.
2. Before each Upwork proposal, verify the canonical asset against the SHA-256 above (`440F06CD...`) or `assets/Yousuf-Zaman-Upwork-Safe-CV.sha256`.
3. Copy this exact asset into the current application's `attachments/` directory, verify the hash matches, and upload it exactly once whenever Upwork provides an attachment field.
4. Confirm the exact filename appears once in the live proposal form and wait for Upwork's upload/scan to complete (`Send` button enabled).

## Maintenance

Only replace the canonical asset when Yousuf explicitly supplies or approves an updated source CV. Rebuild via `E:\Documents\ChatGPT\Job Apply\Professional Experience Pack\cv-builder\build_cv.py`, visually inspect every rendered page, run `scripts/verify_canonical_upwork_safe_cv.py`, sync both `.codex` and `.claude` skill copies, and update this reference plus the `.sha256` file.
