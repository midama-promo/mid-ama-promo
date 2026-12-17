# Audio Release Submission Restore

Base project: `mid-ama-promo-main (8)`
Reference used: `mid-ama-promo-admin-plans-update`

## Restored audio submission flow
- Reconnected the client dashboard to the existing audio release submission wizard.
- Added dashboard entry points for opening the audio release form.
- Newly submitted releases are inserted into the client dashboard immediately and then refreshed from the API.
- Re-enabled the authenticated release submission API instead of returning HTTP 410.
- Submission keeps release and track metadata, artist profile information, credits, target date, and release artwork.
- MP3 files are not requested or uploaded. Track metadata is saved without a file asset, and notification email text explains that masters are delivered separately.
- Client and public release detail views do not show empty audio players or download controls for metadata-only tracks.

## Artwork requirements
- Client audio release form requires exactly 1500 × 1500 px artwork.
- Catalogue Record Maker requires exactly 1500 × 1500 px artwork.
- Server-side artwork upload validation enforces the same exact dimensions.

## Catalogue Record Maker
- Removed MP3 upload control.
- Added optional Pre-save / Smartlink URL field with HTTP(S) validation.
- Distribution statuses are exactly `Delivered`, `Processing`, and `Rejected`.
- Existing legacy statuses are normalized on database load (`Distributed` becomes `Delivered`; other retired statuses become `Processing` unless rejected).
- Artist catalogue cards show the pre-save link and catalogue metadata including release type, genre/subgenre, language, ISRC, UPC, featured artists, composers, producers, C-Line, P-Line, distribution status, and distribution note.

## Validation
- TypeScript/TSX source files passed syntax transpilation checks.
- A full dependency-backed Vite/TypeScript build could not be run in this environment because `npm install` timed out while retrieving dependencies.
