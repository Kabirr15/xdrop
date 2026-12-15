"use server";
import { redirect } from "next/navigation";
import { catalog } from "../../lib/server";
import { parsePost } from "../../lib";
import {
  findPublication,
  maxFileBytes,
  publish,
  storageReady,
} from "../../lib/published";
import { signIn, signOut, signedIn } from "../../lib/studio-session";

export type FormState = { error?: string; slug?: string; title?: string };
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
    return { slug: "post-" + id, title };
  } catch {
    return {
      error:
        "Publishing failed. Try the post link on the homepage before retrying.",
    };
  }
}
