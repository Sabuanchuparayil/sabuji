# Website CMS (Homepage)

Sabuji now supports a file-backed CMS flow for homepage content and assets.

## What can be updated without code changes

- Hero copy (headline, description, trust line, CTA labels/links)
- Hero metrics (score + floating metric cards)
- Navbar labels
- Hero and experience illustration asset paths
- Any of the existing homepage sections that map to CMS fields

Primary content file:

- `content/homepage.json`

## API endpoints

- `GET /api/cms/homepage` -> returns current merged homepage CMS content
- `PUT /api/cms/homepage` -> updates content (requires token)

### Auth for updates

Set server env var:

- `CMS_UPDATE_TOKEN=<your-secret-token>`

Then send updates with either:

- header `x-cms-token: <token>`
- or `Authorization: Bearer <token>`

## Example update command

```bash
# BFF origin only, e.g. export BASE_URL=https://app.example.com
curl -X PUT "$BASE_URL/api/cms/homepage" \
  -H "Content-Type: application/json" \
  -H "x-cms-token: $CMS_UPDATE_TOKEN" \
  -d '{
    "heroText": {
      "titleLead": "Elevate enterprise presence with",
      "titleAccent": "AI-first precision."
    },
    "assets": {
      "heroIllustration": "/images/sabuji-enterprise-hero.svg"
    }
  }'
```

## Notes

- CMS content is merged with safe defaults from code. Missing fields automatically fall back.
- Asset paths must point to files under `public/` (for example `/images/your-asset.svg`).
