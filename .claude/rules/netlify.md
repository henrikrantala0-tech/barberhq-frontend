---
paths:
  - "netlify.toml"
---

# netlify.toml

- Første treff vinner. Alle proxy-regler står før `/:slug`.
- En ny offentlig backend-rute trenger egen regel: `status = 200`, `force = true` og `signed = "NETLIFY_PROXY_SIGN"`.
  Uten signatur ser ikke backend riktig IP.
- `publish = "site"` er det som hindrer lekkasje. Netlify skiller ikke mellom store og små bokstaver i filnavn, men det gjør
  redirect-reglene, så 404-reglene alene er ikke tette.
- `sv`, `da` og `en` er reserverte slugs og 301-es til `/no/`.
- Vakt: `node tools/render/sprak-301.mjs`. `netlify dev` gir 403 på `/no/`, men prod gjør det ikke.
