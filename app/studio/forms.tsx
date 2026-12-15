"use client";
import { startTransition, useActionState, useState } from "react";
import { PublishTicket } from "../../components/effects";
import Link from "next/link";
import { login, logout, publishResource } from "./actions";

export function LoginForm() {
  const [state, submit, busy] = useActionState(login, {});
  return (
    <form action={submit} className="studio-form">
      <label>
        Studio password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {state.error && <p role="alert">{state.error}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function PublishForm() {
  const [state, submit, busy] = useActionState(publishResource, {});
  const [kind, setKind] = useState("file");
  const [tooLarge, setTooLarge] = useState(false);
  const [dismissedReceipt, setDismissedReceipt] = useState<string>();
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => submit(data));
        }}
        className="studio-form"
      >
        <label>
          1. Post link from X (formerly Twitter)
          <input
            name="post"
            placeholder="https://x.com/you/status/…"
            inputMode="url"
            maxLength={2048}
            required
          />
        </label>
        <label>
          2. Resource name
          <input
            name="title"
            placeholder="My workflow guide"
            maxLength={100}
            required
          />
        </label>
        <label>
          Description <span>(optional)</span>
          <textarea name="description" maxLength={300} rows={2} />
        </label>
        <fieldset>
          <legend>3. Choose how to share it</legend>
          <label className="studio-choice">
            <input
              type="radio"
              name="kind"
              value="file"
              checked={kind === "file"}
              onChange={() => {
                setKind("file");
                setTooLarge(false);
              }}
            />{" "}
            Upload a file
          </label>
          <label className="studio-choice">
            <input
              type="radio"
              name="kind"
              value="url"
              checked={kind === "url"}
              onChange={() => {
                setKind("url");
                setTooLarge(false);
              }}
            />{" "}
            Use a resource link
          </label>
        </fieldset>
        {kind === "file" ? (
          <label>
            Resource file <span>(up to 4 MB)</span>
            <input
              name="file"
              type="file"
              required
              aria-invalid={tooLarge}
              onChange={(event) =>
                setTooLarge((event.target.files?.[0]?.size ?? 0) > 4_000_000)
              }
            />
          </label>
        ) : (
          <label>
            Resource URL
            <input
              name="url"
              type="url"
              placeholder="https://…"
              maxLength={2048}
              required
            />
          </label>
        )}
        {(tooLarge || state.error) && (
          <p role="alert">
            {tooLarge
              ? "Choose a file under 4 MB or use a resource link."
              : state.error}
          </p>
        )}
        <button className="primary" disabled={busy || tooLarge}>
          {busy ? "Publishing…" : "Publish resource"}
        </button>
        {state.slug && state.slug !== dismissedReceipt && (
          <PublishTicket
            key={state.slug}
            title={state.title}
            onDismiss={() => setDismissedReceipt(state.slug)}
          />
        )}
        {state.slug && <PublishedLink key={state.slug} slug={state.slug} />}
      </form>
      <form action={logout}>
        <button className="studio-link">Sign out</button>
      </form>
    </>
  );
}

function PublishedLink({ slug }: { slug: string }) {
  const [copyStatus, setCopyStatus] = useState("");
  const href = "/kit/" + slug;

  async function copyLink() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Link copied.");
    } catch {
      setCopyStatus(url);
    }
  }

  return (
    <div>
      <p role="status">
        <strong>Your resource has been published.</strong> Visitors can paste
        the post link on the homepage.
      </p>
      <div className="publication-links">
        <Link href={href}>Open resource ↗</Link>
        <button className="studio-link" type="button" onClick={copyLink}>
          Copy resource link
        </button>
      </div>
      {copyStatus && <p role="status">{copyStatus}</p>}
    </div>
  );
}
