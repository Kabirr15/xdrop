import "server-only";
import { BlobPreconditionFailedError, del, get, list, put } from "@vercel/blob";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, renameSync, unlinkSync } from "node:fs";
import {
  link,
  mkdir,
  readdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type { Details } from "./index";

type UploadedFile = { key: string; filename: string };
type Resource = { url: string } | UploadedFile;
type PublicationInput = { id: string; title: string; description: string };
export type Publication = PublicationInput & {
  resource: Resource;
  unpublished?: boolean;
  deletionId?: string;
  updatedAt?: string;
};

export type LibraryEntry = {
  id: string;
  title: string;
  description: string;
  source: string;
  kind: "file" | "external";
  unpublished: boolean;
  deleting: boolean;
  updatedAt?: string;
  revision: string;
};

export class PublicationConflict extends Error {}
export class PublicationMissing extends Error {}

const root = path.resolve(".studio-data");
const token = () => process.env.BLOB_READ_WRITE_TOKEN;
export const storageReady = () =>
  !!token() || process.env.NODE_ENV === "development";
export const maxFileBytes = 4_000_000;

const postIdPattern = /^[1-9]\d{0,19}$/;
const recordPathPattern = /^posts\/([1-9]\d{0,19})\.json$/;
const fingerprint = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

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

async function read(key: string) {
  const credential = token();
  if (credential) {
    const result = await get(key, {
      access: "private",
      token: credential,
      useCache: false,
    });
    return result?.statusCode === 200
      ? { response: new Response(result.stream), etag: result.blob.etag }
      : null;
  }
  if (!storageReady()) return null;
  try {
    const bytes = await readFile(path.join(root, key));
    return { response: new Response(new Uint8Array(bytes)), etag: undefined };
  } catch (error) {
    if (hasCode(error, "ENOENT")) return null;
    throw error;
  }
}

async function write(key: string, body: Blob, revision?: string) {
  const credential = token();
  if (credential) {
    try {
      await put(key, body, {
        access: "private",
        token: credential,
        addRandomSuffix: false,
        allowOverwrite: revision !== undefined,
        ...(revision !== undefined ? { ifMatch: revision } : {}),
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError)
        throw new PublicationConflict();
      throw error;
    }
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
    if (revision === undefined) {
      await link(temporary, filename);
    } else {
      // In the local dev process, compare and swap the small record without yielding.
      if (fingerprint(readFileSync(filename)) !== revision)
        throw new PublicationConflict();
      renameSync(temporary, filename);
    }
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

async function readPublication(id: string) {
  if (!postIdPattern.test(id)) return null;
  const object = await read(recordKey(id));
  if (!object) return null;
  const text = await object.response.text();
  return {
    record: JSON.parse(text) as Publication,
    revision: object.etag || fingerprint(text),
  };
}

export async function findPublication(id: string): Promise<Publication | null> {
  return (await readPublication(id))?.record ?? null;
}

export async function listPublications(): Promise<LibraryEntry[]> {
  const entries: LibraryEntry[] = [];
  async function append(paths: string[]) {
    const ids = paths.flatMap((key) => recordPathPattern.exec(key)?.[1] ?? []);
    for (let offset = 0; offset < ids.length; offset += 12) {
      const results = await Promise.all(
        ids.slice(offset, offset + 12).map(readPublication),
      );
      for (const result of results) {
        if (!result) continue;
        const { record, revision } = result;
        const { id, title, description, resource, updatedAt } = record;
        entries.push({
          id,
          title,
          description,
          updatedAt,
          revision,
          unpublished: record.unpublished === true,
          deleting: !!record.deletionId,
          kind: "url" in resource ? "external" : "file",
          source:
            "url" in resource
              ? new URL(resource.url).hostname
              : resource.filename,
        });
      }
    }
  }

  const credential = token();
  if (credential) {
    let cursor: string | undefined;
    do {
      const page = await list({
        prefix: "posts/",
        limit: 100,
        cursor,
        token: credential,
      });
      await append(page.blobs.map(({ pathname }) => pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  } else if (storageReady()) {
    const files = await readdir(path.join(root, "posts")).catch((error) => {
      if (hasCode(error, "ENOENT")) return [];
      throw error;
    });
    await append(files.map((name) => "posts/" + name));
  }

  return entries.sort(
    (a, b) =>
      (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id),
  );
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

async function upload(file: File): Promise<UploadedFile> {
  const key = "files/" + randomUUID();
  await write(key, file);
  return { key, filename: file.name.replace(/[\\/]/g, "_").slice(0, 160) };
}

async function removeFile(file: UploadedFile) {
  const credential = token();
  const removal = credential
    ? del(file.key, { token: credential })
    : unlink(path.join(root, file.key));
  await removal.catch((error) => {
    if (!hasCode(error, "ENOENT")) throw error;
  });
}

async function discardFile(file: UploadedFile) {
  await removeFile(file).catch(() => {});
}

async function save(
  record: Publication,
  revision?: string,
  newFile?: UploadedFile,
) {
  try {
    await write(
      recordKey(record.id),
      new Blob([JSON.stringify(record)], { type: "application/json" }),
      revision,
    );
  } catch (error) {
    // A failed response may follow a successful write. Check before removing new uploads.
    const existing = await findPublication(record.id).catch(() => undefined);
    if (existing && JSON.stringify(existing) === JSON.stringify(record)) return;

    if (
      newFile &&
      existing !== undefined &&
      (!existing ||
        !("key" in existing.resource) ||
        existing.resource.key !== newFile.key)
    ) {
      await discardFile(newFile);
    }
    throw error;
  }
}

export async function publish(record: PublicationInput, input: File | URL) {
  const resource =
    input instanceof URL ? { url: input.href } : await upload(input);
  await save(
    { ...record, resource, updatedAt: new Date().toISOString() },
    undefined,
    "key" in resource ? resource : undefined,
  );
}

export async function updatePublication(
  id: string,
  revision: string,
  change: { file: File } | { unpublished: boolean },
) {
  const current = await readPublication(id);
  if (!current) throw new PublicationMissing();
  if (current.revision !== revision) throw new PublicationConflict();
  if (current.record.deletionId) throw new PublicationMissing();
  const record = { ...current.record, updatedAt: new Date().toISOString() };

  if ("unpublished" in change) {
    await save({ ...record, unpublished: change.unpublished }, revision);
    return;
  }

  const previous = record.resource;
  if (!("key" in previous)) throw new PublicationMissing();
  const resource = await upload(change.file);
  await save({ ...record, resource }, revision, resource);
  await discardFile(previous);
}

export async function deletePublication(id: string, revision: string) {
  let current = await readPublication(id);
  if (!current) throw new PublicationMissing();
  if (current.revision !== revision) throw new PublicationConflict();
  if (current.record.unpublished !== true) throw new PublicationMissing();

  // Lock out republishing before removing the upload. A failed cleanup can be retried.
  if (!current.record.deletionId) {
    const deletionId = randomUUID();
    await save({ ...current.record, deletionId }, revision);
    current = await readPublication(id);
    if (!current || current.record.deletionId !== deletionId)
      throw new PublicationConflict();
  }
  if ("key" in current.record.resource) await removeFile(current.record.resource);

  const key = recordKey(id);
  const credential = token();
  try {
    if (credential) {
      await del(key, { token: credential, ifMatch: current.revision });
    } else {
      const filename = path.join(root, key);
      // Keep the local revision check and removal in the same turn.
      if (fingerprint(readFileSync(filename)) !== current.revision)
        throw new PublicationConflict();
      unlinkSync(filename);
    }
  } catch (error) {
    if (hasCode(error, "ENOENT")) return;
    if (error instanceof BlobPreconditionFailedError)
      throw new PublicationConflict();
    throw error;
  }
}

export async function download(resource: UploadedFile) {
  const file = await read(resource.key);
  if (!file?.response.body) return null;
  const safe = resource.filename.replace(/[^A-Za-z0-9._-]/g, "_") || "resource";
  return new Response(file.response.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="' + safe + '"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
