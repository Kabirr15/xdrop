import { catalog, headers } from "../../../lib/server";
import { download, findPublication } from "../../../lib/published";

function redirect(path: string) {
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: path, "Referrer-Policy": "no-referrer" },
  });
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const slug = form?.get("slug");
  if (typeof slug !== "string") return redirect("/unavailable");
  try {
    const id = slug.startsWith("post-") ? slug.slice(5) : null;
    const published = id ? await findPublication(id) : null;
    if (!published)
      return redirect(catalog.resolve(slug)?.target ?? "/unavailable");
    if (published.unpublished) return redirect("/unavailable");
    if ("url" in published.resource) return redirect(published.resource.url);
    const file = await download(published.resource);
    if (file) return file;

    // A replacement can retire the old file between lookup and download.
    const latest = await findPublication(published.id);
    if (
      latest &&
      !latest.unpublished &&
      "key" in latest.resource &&
      latest.resource.key !== published.resource.key
    ) {
      const replacement = await download(latest.resource);
      if (replacement) return replacement;
    }
    return redirect("/unavailable");
  } catch {
    return redirect("/unavailable");
  }
}
