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
    const published =
      slug.startsWith("post-") && (await findPublication(slug.slice(5)));
    if (published)
      return "url" in published.resource
        ? redirect(published.resource.url)
        : ((await download(published.resource)) ?? redirect("/unavailable"));
    return redirect(catalog.resolve(slug)?.target ?? "/unavailable");
  } catch {
    return redirect("/unavailable");
  }
}
