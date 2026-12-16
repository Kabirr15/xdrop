"use client";

import { useActionState, useState } from "react";
import type { LibraryEntry } from "../../lib/published";
import { manageResource } from "./actions";
import { ResourceLinks } from "./resource-links";

export function ResourceLibrary({ entries }: { entries: LibraryEntry[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = entries.filter(({ title, description, id, source }) =>
    [title, description, id, source].some((field) =>
      field.toLowerCase().includes(needle),
    ),
  );

  return (
    <section
      className="studio-library"
      aria-labelledby="resource-library-heading"
    >
      <div className="library-heading">
        <h2 id="resource-library-heading">Resource library</h2>
        <span aria-live="polite">
          {needle ? visible.length + " of " + entries.length : entries.length}{" "}
          {entries.length === 1 ? "resource" : "resources"}
        </span>
      </div>
      {entries.length !== 0 && (
        <label className="library-search">
          Search resources
          <input
            type="search"
            placeholder="Title, filename, or post ID"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {entries.length === 0 ? (
        <p className="library-empty">
          Your published resources will appear here.
        </p>
      ) : visible.length === 0 ? (
        <p className="library-empty">No resources match your search.</p>
      ) : (
        <ul className="library-list">
          {visible.map((entry) => (
            <ResourceRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ResourceRow({ entry }: { entry: LibraryEntry }) {
  const [state, submit, busy] = useActionState(manageResource, {});
  const [panel, setPanel] = useState<"file" | "unpublish">();
  const [editedRevision, setEditedRevision] = useState(entry.revision);

  // Close the editor when its resource changes, including after a successful save.
  const activePanel = editedRevision === entry.revision ? panel : undefined;

  function togglePanel(next: "file" | "unpublish") {
    setEditedRevision(entry.revision);
    setPanel(activePanel === next ? undefined : next);
  }

  return (
    <li className="library-card">
      <div className="library-card-heading">
        <div>
          <h3>{entry.title}</h3>
          <p className="library-source">
            {entry.kind === "file" ? "File" : "Link"} · {entry.source}
          </p>
        </div>
        <span className="library-status" data-unpublished={entry.unpublished}>
          {entry.unpublished ? "Unpublished" : "Published"}
        </span>
      </div>
      {entry.description && (
        <p className="library-description">{entry.description}</p>
      )}
      <p className="library-post">
        Post ID <code>{entry.id}</code>
      </p>
      <div className="library-actions">
        {!entry.unpublished && (
          <ResourceLinks slug={"post-" + entry.id} compact />
        )}
        {entry.kind === "file" && (
          <button
            type="button"
            disabled={busy}
            aria-expanded={activePanel === "file"}
            onClick={() => togglePanel("file")}
          >
            Replace file
          </button>
        )}
        {entry.unpublished ? (
          <form action={submit}>
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="revision" value={entry.revision} />
            <button name="intent" value="restore" disabled={busy}>
              Republish
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={busy}
            aria-expanded={activePanel === "unpublish"}
            onClick={() => togglePanel("unpublish")}
          >
            Unpublish
          </button>
        )}
      </div>
      {activePanel && (
        <form className="library-edit" action={submit}>
          <input type="hidden" name="id" value={entry.id} />
          <input type="hidden" name="revision" value={editedRevision} />
          {activePanel === "file" ? (
            <>
              <label>
                New file <span>(up to 4 MB)</span>
                <input
                  type="file"
                  name="file"
                  required
                  disabled={busy}
                  onChange={(event) => {
                    const input = event.currentTarget;
                    input.setCustomValidity(
                      (input.files?.[0]?.size ?? 0) > 4_000_000
                        ? "Choose a file up to 4 MB."
                        : "",
                    );
                  }}
                />
              </label>
              <p>Existing resource links will serve the new file.</p>
            </>
          ) : (
            <p>
              The resource will be unavailable from post lookup and its public
              link until you republish it.
            </p>
          )}
          <div className="library-edit-controls">
            <button
              className="library-confirm"
              name="intent"
              value={activePanel === "file" ? "replace" : "unpublish"}
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : activePanel === "file"
                  ? "Save replacement"
                  : "Confirm unpublish"}
            </button>
            <button
              type="button"
              onClick={() => setPanel(undefined)}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {state.error && (
        <p className="library-feedback" role="alert">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="library-feedback" role="status">
          {state.message}
        </p>
      )}
    </li>
  );
}
