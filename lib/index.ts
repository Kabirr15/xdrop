import type { Kit, Profile } from "./catalog";
export const invalid =
  "That doesn’t look like a post link from X (formerly Twitter).";
export const unavailable = "This kit is unavailable right now.";
const hosts = [
  "x.com",
  "www.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
];
export function parsePost(value: unknown) {
  if (typeof value !== "string" || value.length > 2048)
    return { error: invalid };
  const raw = value.trim();
  if (!raw) return { error: "Paste the post link first." };
  if (/[\s\\]/.test(raw)) return { error: invalid };
  const address = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
  try {
    const u = new URL(address);
    const authority = address.split("/")[2];
    if (
      !/^[a-z0-9.]+(:\d+)?$/i.test(authority) ||
      u.port ||
      u.username ||
      u.password
    )
      return { error: invalid };
    if (u.hostname === "t.co")
      return {
        error:
          "Open the short link on X (formerly Twitter), then copy the full post link.",
      };
    if (
      !hosts.includes(u.hostname) ||
      address.split(/[?#]/)[0].split("/").slice(3).join("/") !==
        u.pathname.slice(1)
    )
      return { error: invalid };
    u.protocol = "https:";
    const match =
      /^\/(?:[a-z0-9_]{1,15}|i\/web)\/status\/([1-9]\d{0,19})(?:\/(?:photo|video)\/[1-9]\d*)?\/?$/i.exec(
        u.pathname,
      );
    if (match) return { id: match[1] };
  } catch {}
  return { error: invalid };
}

export function checkProfile(p: Profile) {
  for (const [link, allowed] of [
    [p.x, hosts],
    [p.instagram, ["instagram.com", "www.instagram.com"]],
  ] as const) {
    if (!link) continue;
    const url = new URL(link);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !allowed.some((h) => h === url.hostname) ||
      !/^\/[\w.]+\/?$/.test(url.pathname)
    )
      throw Error("Invalid social profile");
  }
  if (p.portrait && !/^\/[\w/-]+\.(png|webp|jpe?g)$/i.test(p.portrait))
    throw Error("Invalid portrait");
}

export function indexKits(
  kits: Kit[],
  read: (key: string) => string | undefined,
) {
  const posts = new Map<string, Kit>(),
    slugs = new Map<string, Kit>();
  for (const kit of kits) {
    if (
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(kit.slug) ||
      slugs.has(kit.slug) ||
      !kit.title.trim() ||
      !kit.description.trim() ||
      !kit.posts.length ||
      !/^KIT_[A-Z0-9_]+_URL$/.test(kit.setting)
    )
      throw Error("Check kit " + kit.slug);
    slugs.set(kit.slug, kit);
    for (const post of kit.posts) {
      const { id } = parsePost(post);
      if (!id || posts.has(id))
        throw Error("Invalid or duplicate post in " + kit.slug);
      posts.set(id, kit);
    }
  }
  function resolve(slug: string) {
    const kit = slugs.get(slug);
    if (!kit?.active) return;
    const raw = read(kit.setting);
    if (
      !raw ||
      !/^https:\/\/[^/@\s\\]+(?:[/?#]|$)/i.test(raw) ||
      /[\s\\]/.test(raw)
    )
      return;
    try {
      const url = new URL(raw);
      if (url.port || url.username || url.password) return;
      const { title, description, kind } = kit;
      return {
        target: url.href,
        details: { title, description, slug, kind, hostname: url.hostname },
      };
    } catch {
      return;
    }
  }
  function lookup(raw: unknown) {
    const parsed = parsePost(raw);
    if (!parsed.id) return { error: parsed.error, status: 400 };
    const kit = posts.get(parsed.id);
    if (!kit)
      return { error: "I haven’t attached a kit to that post.", status: 404 };
    const result = resolve(kit.slug);
    return result
      ? { kit: result.details, status: 200 }
      : { error: unavailable, status: 404 };
  }
  return { lookup, resolve };
}
export type Details = NonNullable<
  ReturnType<ReturnType<typeof indexKits>["resolve"]>
>["details"];
