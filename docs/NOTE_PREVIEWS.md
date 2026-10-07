# Shared note previews

The Cloudflare Worker serves a note-specific PNG at `/og/notes/<note-reference>.png?v=2` and injects its Open Graph and Twitter image metadata into the initial HTML for `/notes/<note-reference>`. Browser navigation does not wait for a relay lookup or image rendering. The share dialog requests the same PNG, shares links on the current app's origin, and keeps link sharing available if generation fails.

The image is 1200 × 630. Its gradient is seeded by the signed note ID, giving notes different vivid backgrounds without changing their appearance on every request. A dark card includes the author profile when available, a publication date in UTC, a text excerpt, media labels, and the 3D particle Halo favicon with a faded `haloapp.fyi` watermark. Text has a 440-code-point budget and a five-line visual clamp. Either form of truncation shows “Continue reading.”

## Public data and rendering

- Accepted pointers: hexadecimal event IDs, `note`, `nevent`, and public-content `naddr` coordinates.
- Public kinds: short notes, pictures, video, file metadata, voice messages, articles, live streams, addressable video, and music tracks. Private messages, gift wraps, and private lists are excluded.
- Retrieval uses the fixed public relay set in `workers/og/relay.ts`. Pointer hints can reorder those relays but cannot add outbound destinations. Each query is bounded and verifies event signatures and filter matches.
- Media recognition uses event kinds, `imeta` MIME information, and common URL extensions. Audio MIME information and voice kinds override MP4/WebM container extensions.
- Content-warning notes show “Sensitive content” instead of the note text. Media is indicated by labels; its files are not downloaded or played by the renderer.
- Missing author metadata falls back to the author's shortened public key. Failed or oversized avatars fall back to initials.
- Avatar requests accept only HTTPS raster images, reject redirects and private host/IP literals, and stop after 256 KiB or two seconds. Note text is escaped; the screenshot document has no external resources and only runs the trusted layout-overflow check.

## Configuration and caching

`wrangler.jsonc` defines a `BROWSER` binding for each environment. The implementation uses Cloudflare's built-in `quickAction('screenshot', ...)` with no additional package or API token. Local development uses the remote browser binding, so rendering consumes Cloudflare Browser Run usage. The Worker compatibility date already supports Quick Actions.

Successful images are cached for 24 hours, normalized by note ID or addressable coordinate, renderer version, and request origin. Different pointers to the same note share a cache entry. Increase `NOTE_PREVIEW_VERSION` in `src/lib/note-preview.ts` after changing the rendered appearance. Social platforms maintain their own preview caches independently.

Notes unavailable on the preview relays return an uncached 404; rendering failures return an uncached 503. The React dialog explains that the preview is unavailable and leaves the share buttons active. The initial HTML still advertises the image URL so a later crawler request can retry it. The legacy Netlify and static-only hosting paths do not run this Cloudflare feature.

## Local verification

```sh
npm run guardrails:full
npm run worker:typecheck
npm run worker:check
# Uses the authenticated Cloudflare account for the browser binding.
npx wrangler dev --env staging --port 8788
```

Visit `http://localhost:8788/notes/<public-note-reference>` and open Share. Fetch the same page with JavaScript disabled or a crawler user agent and confirm there is exactly one `og:image` and one `twitter:image`. Fetch that PNG and confirm its MIME type and 1200 × 630 dimensions; repeat through a different pointer to the same note to check the cache. Exercise short text, long text, image/video/audio notes, missing metadata, malformed references, unavailable notes, and unsupported request methods.

Regression tests cover public pointer decoding, private-kind rejection, signature and filter verification, Unicode truncation, media MIME precedence, malformed profiles, content warnings, escaping, gradients, metadata, and outbound destination validation. Worker tests are included in the normal test runner and staged checks.
