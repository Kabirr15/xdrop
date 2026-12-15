import "server-only";
import { del, get, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { link, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Details } from "./index";

type Resource = { url: string } | { key: string; filename: string };
export type Publication = {
  id: string;
  title: string;
  description: string;
  resource: Resource;
};
const root = path.resolve(".studio-data");
const token = () => process.env.BLOB_READ_WRITE_TOKEN;
export const storageReady = () =>
  !!token() || process.env.NODE_ENV === "development";
export const maxFileBytes = 4_000_000;

function recordKey(id: string) {
  return "posts/" + id + ".json";
}
function hasCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
async function read(key: string): Promise<Response | null> {
  const credential = token();
  if (credential) {
    const result = await get(key, {
      access: "private",
      token: credential,
      useCache: false,
    });
    return result?.statusCode === 200 ? new Response(result.stream) : null;
  }
  if (!storageReady()) return null;
  try {
    return new Response(new Uint8Array(await readFile(path.join(root, key))));
  } catch (error) {
    if (hasCode(error, "ENOENT")) return null;
    throw error;
  }
}
async function write(key: string, body: Blob) {
  const credential = token();
  if (credential) {
    await put(key, body, {
      access: "private",
      token: credential,
      addRandomSuffix: false,
      allowOverwrite: false,
    });
    return;
  }
  if (!storageReady()) throw Error("Storage is unavailable.");
  const filename = path.join(root, key);
  await mkdir(path.dirname(filename), { recursive: true });
  const temporary = filename + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temporary, new Uint8Array(await body.arrayBuffer()), {
      flag: "wx",
    });
    await link(temporary, filename);
  } finally {
    await unlink(temporary).catch(() => {});
  }
}
export async function findPublication(id: string): Promise<Publication | null> {
  if (!/^[1-9]\d{0,19}$/.test(id)) return null;
  return (await read(recordKey(id)))?.json() ?? null;
}
export function publicDetails(record: Publication): Details {
  const { id, title, description, resource } = record;
  const slug = "post-" + id;
  return "url" in resource
    ? {
        slug,
        title,
        description,
        kind: "external",
        hostname: new URL(resource.url).hostname,
      }
    : { slug, title, description, kind: "file", hostname: "" };
}
export async function publish(
  record: Omit<Publication, "resource">,
  input: File | URL,
) {
  const resource: Resource =
    input instanceof URL
      ? { url: input.href }
      : {
          key: "files/" + randomUUID(),
          filename: input.name.replace(/[\\/]/g, "_").slice(0, 160),
        };
  if ("key" in resource) await write(resource.key, input as File);
  try {
    await write(
      recordKey(record.id),
      new Blob([JSON.stringify({ ...record, resource })], {
        type: "application/json",
      }),
    );
  } catch (error) {
    if ("key" in resource) {
      // Keep the asset if the record write succeeded before a connection error.
      const existing = await findPublication(record.id).catch(() => undefined);
      if (
        existing !== undefined &&
        (!existing ||
          !("key" in existing.resource) ||
          existing.resource.key !== resource.key)
      ) {
        const credential = token();
        if (credential)
          await del(resource.key, { token: credential }).catch(() => {});
        else await unlink(path.join(root, resource.key)).catch(() => {});
      }
    }
    throw error;
  }
}
export async function download(resource: { key: string; filename: string }) {
  const file = await read(resource.key);
  if (!file?.body) return null;
  const safe = resource.filename.replace(/[^A-Za-z0-9._-]/g, "_") || "resource";
  return new Response(file.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="' + safe + '"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
