import type { Details } from "../lib";
export default function Action({ kit }: { kit: Details }) {
  const file = kit.kind === "file";
  return (
    <form method="post" action="/api/delivery">
      <input type="hidden" name="slug" value={kit.slug} />
      <button className="primary">
        {file ? "Download kit" : "Open kit"}{" "}
        <span aria-hidden>{file ? "↓" : "↗"}</span>
      </button>
      {kit.hostname && (
        <small className="block text-center mt-2">{kit.hostname}</small>
      )}
    </form>
  );
}
