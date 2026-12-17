"use client";
import { useRef, useState } from "react";
import type { Details } from "../lib";
import Action from "./action";
export default function Finder() {
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const pendingLookup = useRef<AbortController>(null);
  const [error, message] = useState("");
  const [busy, loading] = useState(false);
  const [kit, result] = useState<Details>();
  function reset() {
    generation.current++;
    pendingLookup.current?.abort();
    pendingLookup.current = null;
    loading(false);
    message("");
    result(undefined);
  }
  async function paste() {
    const field = input.current!;
    field.focus();
    const version = generation.current;
    try {
      const value = await navigator.clipboard.readText();
      if (version !== generation.current) return;
      if (!value) throw Error();
      reset();
      field.value = value;
    } catch {
      if (version === generation.current)
        message("Paste the link manually in the field.");
    }
  }
  async function find(event: React.FormEvent) {
    event.preventDefault();
    if (pendingLookup.current) return;
    reset();
    const version = generation.current;
    const url = input.current!.value;
    if (!url.trim()) {
      input.current!.focus();
      message("Paste the post link first.");
      return;
    }
    loading(true);
    const controller = new AbortController();
    pendingLookup.current = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (version !== generation.current) return;
      if (data.error) message(data.error);
      else if (response.ok && data.kit) {
        result(data.kit);
        if (document.activeElement === input.current)
          document
            .querySelector<HTMLButtonElement>(".finder .primary")
            ?.focus();
      } else throw Error();
    } catch {
      if (version === generation.current)
        message("Couldn’t check that link. Try again.");
    } finally {
      clearTimeout(timer);
      if (pendingLookup.current === controller) {
        pendingLookup.current = null;
        loading(false);
      }
    }
  }
  return (
    <>
      <form onSubmit={find} className="finder">
        <label htmlFor="post">Post link</label>
        <div className="field">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M10 14l4-4M8 11l-3 3a4 4 0 005.7 5.7l3-3M16 13l3-3a4 4 0 00-5.7-5.7l-3 3" />
          </svg>
          <input
            id="post"
            ref={input}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="x.com/username/status/…"
            onChange={reset}
            aria-invalid={!!error}
            aria-describedby="hint feedback"
          />
          <button type="button" onClick={paste}>
            Paste
          </button>
        </div>
        <small id="hint">On X (formerly Twitter), tap Share → Copy link.</small>
        <button className="primary" aria-disabled={busy}>
          {busy ? (
            "Finding your kit…"
          ) : (
            <>
              Find resource{" "}
              <svg
                aria-hidden
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 12h17m-7-7 7 7-7 7" />
              </svg>
            </>
          )}
        </button>
      </form>
      <div role="status" id="feedback">
        {error}
        {busy && <span className="sr-only">Finding your kit…</span>}
        {kit && (
          <article>
            <h2>{kit.title}</h2>
            <p>{kit.description}</p>
            <Action kit={kit} />
          </article>
        )}
      </div>
    </>
  );
}
