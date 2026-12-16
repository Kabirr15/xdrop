# XDrop

You posted the resource. Your replies still look like a lost-and-found desk.
Give readers one place to paste a post link from X (formerly Twitter) and get the resource you shared.

The algorithm can bring people to the post. It can also bury the useful reply under twelve blue checks. If Elon Musk wants your template, he can paste the link like everyone else.


![Visitor homepage with centered Kabir Taj lettering and a monochrome castle](docs/desktop.webp)

**Try the live demo** · [xdrop-seven.vercel.app](https://xdrop-seven.vercel.app/) · [Mobile preview](docs/mobile.webp)

## Why I built it

I wanted to share guides, templates, and tools on X without sending the same link in replies and DMs. I publish the resource once in Studio and put the lookup page in my bio. Readers paste the post they came from, and the site finds the matching resource. When I want to send someone straight there, I share the direct page from Studio.

## Architecture

XDrop is a single **Next.js App Router** app with two entry points. Creators publish and manage resources from a password-protected Studio. Readers paste a post URL from X (formerly Twitter) on the homepage or open a kit link directly. Both flows use the same post ID to find the resource.

```mermaid
flowchart TB
    subgraph Creator["Creator"]
        direction LR
        Studio["Studio /studio"] --> Publish["Publish server action"]
        Studio --> Library["Search and manage resources"]
    end

    subgraph Reader["Reader"]
        direction LR
        Paste["Paste a post URL from X (formerly Twitter)"] --> Lookup["POST /api/lookup"]
        Kit["Open a shared kit link"] --> Page["/kit/post-ID"]
        Lookup --> Open["Open resource"]
        Page --> Open
        Open --> Delivery["POST /api/delivery"]
    end

    Publish -->|"Write mapping and optional file"| Storage[("Private Blob in production<br/>Local files in development")]
    Library -->|"List records and save file or visibility changes"| Storage
    Lookup -->|"Read metadata by post ID"| Storage
    Page -->|"Read metadata by post ID"| Storage
    Delivery -->|"Resolve saved resource"| Storage
    Delivery --> Result["File download or HTTPS redirect"]
```

| Design decision | Why |
|---|---|
| **Use the X post ID as the key** | A validated URL yields the ID locally. Readers can paste either a supported x.com or twitter.com link, and the app needs no X API calls or credentials. [URL parser](lib/index.ts) |
| **Keep publishing behind the server** | Studio validates the input and checks a signed, expiring session cookie before saving. The storage write rejects an existing key, so two publish attempts cannot silently overwrite the same mapping. [Publish action](app/studio/actions.ts) · [Session code](lib/studio-session.ts) |
| **Store one record per post** | The current workflow needs a direct lookup by ID. A JSON object holds the title, description, and file reference or external URL. Uploaded files have separate keys. This keeps the data model small without a separate database. [Storage code](lib/published.ts) |
| **Separate lookup from delivery** | Lookup returns public metadata. Delivery resolves the stored destination on the server and streams the file or redirects. The storage credential stays server-side. [Lookup route](app/api/lookup/route.ts) · [Delivery route](app/api/delivery/route.ts) |

The current design serves one creator and one resource per post. Studio searches the catalog it loads from storage. A large catalog, edit history, or multiple creator accounts would be reasons to revisit the data model. [Full code walkthrough](docs/architecture.md)

## Make it yours

XDrop gives creators on X (formerly Twitter) a resource site they can customize and run under their own domain. Change the name, design, and copy, then publish from Studio. There is no separate resource-delivery subscription. Hosting, storage, and a custom domain can still have costs.

Clone the repository and open it in your coding agent. Start with this prompt and add whatever you want to change.

> Turn XDrop into my resource site for X (formerly Twitter). Use my name, brand, and X profile link. Change the headline, colors, fonts, and background to fit my style. Update the page title and previews, then check that publishing and resource lookup still work.

The site name and creator profile are in [lib/catalog.ts](lib/catalog.ts). The home page is in [app/page.tsx](app/page.tsx), the theme is in [app/globals.css](app/globals.css), and the images are in [public/](public/).

## 01 · Run the site

With Node.js 22 installed, run `npm ci` and `npm run dev`.

- [Visitor homepage](http://localhost:3000)
- [Publisher Studio](http://localhost:3000/studio)
- [Sample resource](http://localhost:3000/kit/example)

For local publishing, set `STUDIO_PASSWORD` in `.env.local` to a generated password of at least 16 characters and restart the dev server. Local publishing stores files and mappings in the ignored `.studio-data/` directory.

## 02 · Publish your first resource

1. Select **Publisher Studio** on the homepage and sign in with your studio password.
2. Paste the URL of your post on X (formerly Twitter) and name the resource.
3. Upload a file up to 4 MB or enter the HTTPS URL for a hosted resource. For larger files, use a hosted download link.
4. Select **Publish resource**. Use **Open resource** to preview the public page or **Copy resource link** to share it. Visitors can also paste the post URL on the homepage.

The studio requires a password. Visitors can look up posts and open published resources without signing in. Publish material you intend to make available to people who have those links.

### Manage resources

The **Resource library** lists records published through Studio. Search by title, description, filename or destination domain, and post ID. Use **Open** to check the public page or **Copy link** to share it.

- **Replace file** uploads a new file for an existing resource. Its post mapping and public URL stay the same.
- **Unpublish** blocks the post lookup, direct resource page, and download. Studio keeps the record and current file in private storage.
- **Republish** restores public access through the same post URL and direct link.

The 4 MB upload limit also applies to replacements.

## 03 · Set up private storage on Vercel

Vercel Blob is where the tool keeps uploaded files and the record that connects each post to its resource. When you publish an external link, the store keeps the mapping while the file stays with its original host. Once setup is complete, publish through the studio whenever you have a new resource. No code changes or redeployments are needed for each post.

Private means that your site’s server needs a credential to read or write storage. When a visitor finds a published resource, the site streams the uploaded file as a download or opens the external link. Visitors use the public resource page or the post lookup and never receive the storage credential. [Vercel Private Blob documentation](https://vercel.com/docs/vercel-blob/private-storage)

1. Import the GitHub repository into Vercel using the Next.js preset.
2. From your Vercel project, open **Storage**, choose **Blob**, and select **Private**. Connect the store to the project’s Production environment. Check **Settings → Environment Variables** for the linked `BLOB_READ_WRITE_TOKEN`.
3. Add a strong, unique `STUDIO_PASSWORD` of at least 16 characters. This is the password you enter at `/studio`. Set `SITE_URL` to the public HTTPS origin for link previews. The live Studio uses the Production password. Your local preview uses `.env.local`. Redeploy after changing the Production environment values.
4. Deploy manually. Open `/studio` on the deployed domain, publish one test resource, then verify it from a signed-out window. Local uploads stay in `.studio-data/` on your computer, so publish any resources you want live through the deployed studio.

The studio accepts files up to 4 MB. Use an HTTPS link for larger resources. [Vercel server upload limits](https://vercel.com/docs/vercel-blob/server-upload)

## Which host should I use?

**Vercel is the quickest setup for this version.** The app already uses its private Blob storage, and you can publish in Studio once the setup is done. Vercel Hobby is for personal, non-commercial use. Check plan eligibility and usage limits for your site. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Blob quotas and pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing)

If you want to learn edge deployment, Cloudflare Workers with R2 is a good next build. It needs framework compatibility checks and a storage adapter for R2. If you want to run a conventional Node server, Railway is another option. Keep the Vercel Blob backend or implement a production storage adapter for your chosen provider. [Cloudflare Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) · [Railway Next.js guide](https://railway.com/guides/nextjs)

## 04 · Check the build

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The browser smoke test uses Chrome. Start `npm run dev -- -p 3010`, then run `node review.mjs` in another terminal.

The resource library was also verified on the live Vercel deployment. Signed-out requests downloaded the replacement file byte for byte at the same URL, lost access after unpublishing, and regained access after republishing.

## License

XDrop is available under the [MIT License](LICENSE). You can use, modify, and redistribute it, including for commercial projects, with the license and copyright notice included. Third-party dependencies retain their own licenses.
