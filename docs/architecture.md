# XDrop architecture

XDrop is one Next.js app with two entry points. Readers use the public homepage and resource pages. The creator uses a password-protected Studio to publish, find, and manage resources. They share the same storage and post-ID parser.

```mermaid
flowchart LR
  Creator --> Studio["/studio"]
  Studio --> Publish["Publish server action"]
  Publish --> Store["Private Blob or local files"]
  Studio --> Library["Search and manage resources"]
  Library --> Store
  Reader --> Finder["/"]
  Finder --> Lookup["POST /api/lookup"]
  Lookup --> Store
  Reader --> Kit["/kit/post-ID"]
  Kit --> Store
  Finder --> Delivery["POST /api/delivery"]
  Kit --> Delivery
  Delivery --> Store
  Delivery --> Result["Download or HTTPS redirect"]
```

## Read the code in this order

| File | What to look for |
|---|---|
| [app/layout.tsx](../app/layout.tsx), [app/page.tsx](../app/page.tsx) | Site metadata, shared visual layout, and the visitor homepage. |
| [lib/catalog.ts](../lib/catalog.ts), [lib/server.ts](../lib/server.ts) | Branding, creator profile, and a small optional code-defined catalog. The example kit is development-only. |
| [lib/index.ts](../lib/index.ts) | Post URL validation and normalization. The numeric ID stays a string, preserving precision. No request is sent to X (formerly Twitter). |
| [app/studio/page.tsx](../app/studio/page.tsx), [app/studio/forms.tsx](../app/studio/forms.tsx) | Studio login and publishing forms. The ticket is a visual receipt after the write succeeds. |
| [app/studio/library.tsx](../app/studio/library.tsx), [app/studio/resource-links.tsx](../app/studio/resource-links.tsx) | Search the Studio catalog, copy links, replace files, and manage publication status. |
| [lib/studio-session.ts](../lib/studio-session.ts), [app/studio/actions.ts](../app/studio/actions.ts) | Password check, cookie signing, authorization, and server-side validation of publish and management requests. |
| [lib/published.ts](../lib/published.ts) | Storage, catalog listing, conditional updates, visibility status, public metadata, and download headers. |
| [app/finder.tsx](../app/finder.tsx), [app/api/lookup/route.ts](../app/api/lookup/route.ts) | Reader input and lookup. The response includes public metadata, without exposing storage keys or the full destination URL. |
| [app/kit/[slug]/page.tsx](../app/kit/%5Bslug%5D/page.tsx), [app/api/delivery/route.ts](../app/api/delivery/route.ts) | Shareable page and resource delivery. The delivery handler resolves the destination from stored data. |

## Follow one resource through the app

1. **Sign in.** The server compares the studio password and issues an eight-hour, signed, HTTP-only cookie. Production cookies use HTTPS. The publish and management actions verify the signature and expiry on every request.
2. **Publish.** Studio accepts one upload up to 4 MB or one HTTPS destination. The action validates the post URL and checks for an existing mapping. Uploads get unique keys under `files/`. The record under `posts/<id>.json` stores the title, description, and either the upload reference or the external URL. Initial publication rejects overwrites, so concurrent publishes cannot silently replace the mapping.
3. **Look up.** The visitor submits a supported x.com or twitter.com post URL. The server extracts the post ID, reads the matching record by key, and falls back to the code-defined catalog if needed. The browser gets the title, description, action type, and shareable slug.
4. **Deliver.** The browser submits that slug. The server reads the record again and responds with a file attachment or a redirect to the saved HTTPS destination. Published resources are accessible from the public route without a creator login.

## Manage published resources

- **List and search.** Studio reads publication records under `posts/`. Production listing follows Blob pagination and caps how many records it reads concurrently. The browser filters the returned metadata as you type.
- **Replace a file.** The server uploads a new file under a unique key, then updates the existing post record with a revision check. Production uses the Blob ETag. Local development checks a hash of the current record. A stale edit asks the creator to refresh. The post ID and public slug stay stable, and the server attempts to remove the old file after the record points to the replacement.
- **Change visibility.** Unpublish marks the record unavailable to lookup, direct page, and delivery routes. The record and current file remain in private storage. Republish clears that flag and restores the existing links.

## Why this stack

- **Next.js, React, and TypeScript** keep UI, server routes, and publishing actions in one project. TypeScript describes the data the app passes between them. Next.js runs on Node.js, which provides filesystem access and HMAC signing.
- **Private Vercel Blob** persists uploads and JSON records across deployments. The app looks records up by exact key, so this design needs no separate database or search index. Local development uses the ignored `.studio-data/` directory.
- **Tailwind, CSS, Geist, and VT323** cover styling and typography. The snow uses Canvas 2D. The publication receipt uses a native dialog, a button with pointer and keyboard support, and CSS animation. Both run in the browser, outside the server-side resource path.
- **npm, ESLint, TypeScript, and Playwright** provide install, lint, type, and browser checks. `npm test` runs the post parser and catalog tests. `npm run build` verifies the production build.

## What to revisit if the project grows

This design serves a single creator and one resource per post. Server-side search across a large catalog, version history, or multiple creators would justify revisiting the storage and account models. A move to another storage provider starts at `lib/published.ts`. The included filesystem implementation is for local development. A deployment to a persistent server volume would need a production adapter and a backup plan.
