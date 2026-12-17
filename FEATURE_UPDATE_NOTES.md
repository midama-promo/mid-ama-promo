# Mid-Ama Promo — Feature Update and Repair

## Pre-save page repair
- Fixed the malformed JSX on the artwork background element that prevented the public pre-save page from compiling/rendering.
- Removed the undefined `ArrowLeft` reference and removed the Mid-Ama Promo back/navigation link from generated pre-save pages.
- Existing Feature.fm / SoundBlast and Shift Music Linkfire host handling remains in the Smart Pre-Save manager.

## VEVO channel applications
- Clients can apply for a VEVO channel and view Pending, Approved or Rejected status.
- Admins can review applications and approve or reject them.
- New application email notifications continue to use the existing Resend mail transport and are addressed to midnightamapiano@yahoo.com.

## Video submissions removed
- The client and admin video-submission UI, upload route, submission/status API routes, video-specific mailer functions, and video asset access logic have been removed.
- Legacy `videoSubmissions` state is retained only for backward-compatible data preservation; it is no longer exposed or processed.

## Data safety
- No database reset, user recreation, release replacement, or destructive migration was added.
- Legacy `videoSubmissions` state is retained when present so this update does not discard historical data; no new submissions can be created.
- No existing email campaign system was replaced or modified.

## Verification
- TypeScript/TSX syntax transpilation passed for all modified source files.
- A complete dependency-backed Vite build could not be run in this environment because `npm install` timed out. Run `npm install` and `npm run build` in the deployment environment before publishing.
- Ensure the existing `DATABASE_URL`, R2 credentials, `RESEND_API_KEY` and `EMAIL_FROM` environment variables are configured. Artwork uploads accept square JPG/PNG files from 1500×1500 through 3000×3000 pixels inclusive.


## Release audio, catalogue royalties and client change requests
- Restored MP3-only audio master uploads on the release submission workflow. Each submitted track requires its own MP3 master (100 MB maximum); catalogue record creation remains artwork/metadata/royalty-only and does not accept MP3 uploads.
- Added per-track genre, sub-genre, language, composer and producer fields. Composer/producer credits are validated to include a first name and surname.
- Release type is detected from track count: 1 track = Single, 2–6 tracks = EP, 7+ tracks = Album.
- Catalogue records require a positive assigned royalty amount. New catalogue records are linked to a release record so their royalty balance and release change workflow are available in the client portal.
- Clients can request MP3 replacement, metadata changes (written instructions), and replacement cover artwork. Administrators can mark each request Processing, Approved or Rejected. Approved audio/artwork requests update the release asset and linked catalogue record.
- Client release detail now includes a workflow progress indicator. A brief tap-feedback flash was added without changing the existing MotionSystem/reveal animation sequence.
- Removed plan/billing UI, plan management controls, pricing section/navigation, Paystack plan routes and the obsolete plan component files. The existing royalty withdrawal flow was not changed.

## Verification status for this update
- Modified TS/TSX files passed TypeScript parser/syntax checks. Full dependency-backed build remains unverified because dependency installation timed out in this environment; the remaining TypeScript diagnostics from no-dependency checks are existing environment/type-resolution issues in unrelated sections. Run `npm install` and `npm run build` before deploying.
