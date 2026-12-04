---
"affect-kit": patch
---

The published types now carry the element globals. `document.querySelector('affect-kit-rater')` is typed as `AffectKitRater` (and likewise for `result`, `compare` and `face`), and the rater's `change` and `commit` events have a typed `event.detail`. The element classes are declared once, in `index.d.ts`, and the other entries re-export them, so a project can import several entries with `skipLibCheck` off, and `AffectKitRater` from `affect-kit/rater` is the same class as the one from `affect-kit`.
