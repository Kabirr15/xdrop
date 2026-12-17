"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { catalog } from "../../lib/server";
import { parsePost } from "../../lib";
import {
  deletePublication,
  findPublication,
  PublicationConflict,
  PublicationMissing,
  updatePublication,
  maxFileBytes,
  publish,
  storageReady,
} from "../../lib/published";
import { signIn, signOut, signedIn } from "../../lib/studio-session";

export type FormState = {
  error?: string;
  slug?: string;
  title?: string;
  receiptId?: string;
};
export async function login(_: FormState, data: FormData): Promise<FormState> {
  const password = data.get("password");
  if (typeof password !== "string" || !(await signIn(password)))
    return { error: "That password didn’t work." };
  redirect("/studio");
}
export async function logout() {
  await signOut();
  redirect("/studio");
}
export async function publishResource(
  _: FormState,
  data: FormData,
): Promise<FormState> {
  if (!(await signedIn()))
    return { error: "Your session expired. Reload and sign in again." };
  if (!storageReady())
    return { error: "Connect private storage before publishing." };
  const post = data.get("post");
  const { id, error } = parsePost(post);
  if (!id) return { error };
  const title = String(data.get("title") ?? "").trim();
  const description = String(data.get("description") ?? "").trim();
  if (!title || title.length > 100 || description.length > 300)
    return {
      error:
        "Enter a name up to 100 characters and a description up to 300 characters.",
    };
  const upload = data.get("file");
  const url = String(data.get("url") ?? "").trim();
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  if (file && url) return { error: "Choose a file or a resource link." };
  if (!file && !url)
    return { error: "Choose a file or enter a resource link." };
  if (file && file.size > maxFileBytes)
    return { error: "Choose a file under 4 MB or enter a resource link." };
  let input: File | URL;
  if (file) input = file;
  else {
    try {
      const target = new URL(url);
      if (
        url.length > 2048 ||
        target.protocol !== "https:" ||
        target.username ||
        target.password ||
        target.port
      )
        throw Error();
      input = target;
    } catch {
      return { error: "Enter a full resource link starting with https://." };
    }
  }
  try {
    if (
      catalog.lookup(post).status === 200 ||
      catalog.resolve("post-" + id) ||
      (await findPublication(id))
    )
      return { error: "This post already has a resource." };
    await publish({ id, title, description }, input);
    revalidatePath("/studio");
    return { slug: "post-" + id, title, receiptId: crypto.randomUUID() };
  } catch {
    return {
      error:
        "Publishing failed. Try the post link on the homepage before retrying.",
    };
  }
}

export async function manageResource(
  _: { error?: string; message?: string },
  data: FormData,
): Promise<{ error?: string; message?: string }> {
  if (!(await signedIn()))
    return { error: "Your session expired. Reload and sign in again." };
  if (!storageReady()) return { error: "Storage is unavailable." };
  const id = data.get("id");
  const revision = data.get("revision");
  const intent = data.get("intent");
  if (
    typeof id !== "string" ||
    typeof revision !== "string" ||
    !revision ||
    revision.length > 256
  )
    return { error: "Refresh Studio and try again." };

  try {
    let message: string;
    if (intent === "replace") {
      const file = data.get("file");
      if (
        !(file instanceof File) ||
        file.size === 0 ||
        file.size > maxFileBytes
      )
        return { error: "Choose a file up to 4 MB." };
      await updatePublication(id, revision, { file });
      message = "File replaced. The public link is unchanged.";
    } else if (intent === "unpublish" || intent === "restore") {
      const unpublished = intent === "unpublish";
      await updatePublication(id, revision, { unpublished });
      message = unpublished ? "Resource unpublished." : "Resource republished.";
    } else if (intent === "delete") {
      await deletePublication(id, revision);
      message = "Resource deleted.";
    } else {
      return { error: "Choose a resource action." };
    }
    revalidatePath("/studio");
    revalidatePath("/kit/post-" + id);
    return { message };
  } catch (error) {
    if (intent === "delete") revalidatePath("/studio");
    if (error instanceof PublicationConflict)
      return { error: "This resource changed. Refresh Studio and try again." };
    if (error instanceof PublicationMissing)
      return { error: "This resource is unavailable for that action." };
    return {
      error:
        "Couldn’t save your change. Refresh Studio to check the current state.",
    };
  }
}
