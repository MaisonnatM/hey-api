---
'@hey-api/shared': patch
---

**parser**: drop `allOf` members with only annotations so they no longer produce an `unknown` intersection, e.g. `.and(z.unknown())` (hey-api/hey-api#4433)
