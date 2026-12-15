import Link from "next/link";
import { unavailable } from "../lib";
export default function Missing() {
  return (
    <section className="detail">
      <h1>{unavailable}</h1>
      <Link href="/">← Find another kit</Link>
    </section>
  );
}
