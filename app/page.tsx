import Link from "next/link";
import { profile } from "../lib/catalog";
import Finder from "./finder";

export default function Home() {
  return (
    <section className="visitor">
      <h1>{profile.headline?.trim() || profile.name}</h1>
      <p className="visitor-headline">
        {profile.intro || "The resource behind the post."}
      </p>
      <p className="visitor-instruction">
        Paste a post link from X (formerly Twitter) to open its resource.
      </p>
      <Finder />
      <Link className="publisher-entry" href="/studio">
        Publisher Studio ↗
      </Link>
    </section>
  );
}
