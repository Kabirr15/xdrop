import { parsePost } from "../../../lib";
import { catalog, headers } from "../../../lib/server";
import { findPublication, publicDetails } from "../../../lib/published";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { id } = parsePost(body?.url);
  try {
    const published = id ? await findPublication(id) : null;
    if (published?.unpublished)
      return Response.json(
        { error: "That resource is unavailable." },
        { status: 404, headers },
      );
    if (published)
      return Response.json({ kit: publicDetails(published) }, { headers });
    const { status, ...result } = catalog.lookup(body?.url);
    return Response.json(result, { status, headers });
  } catch {
    return Response.json(
      { error: "Couldn’t check that link. Try again." },
      { status: 503, headers },
    );
  }
}
