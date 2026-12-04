---
'@affect-kit/react': minor
---

`<Rater>` takes `onReveal`, fired once when the words first show (the face settled, or words were chosen without the face).

**Breaking, from affect-kit:** `Rating.face` can be `null`. A rating chosen with words only has no face, so code that reads `rating.face.v` needs a check, or `ratingPosition(rating)` from affect-kit for one position that falls back to the words. `useAverageRatings` averages only the faces that were set.
