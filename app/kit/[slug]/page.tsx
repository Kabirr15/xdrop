import { findPublication, publicDetails } from "../../../lib/published";
import { catalog } from "../../../lib/server";
import { profile } from "../../../lib/catalog";
import Action from "../../action";
import Link from "next/link";
import { notFound } from "next/navigation";
async function resolveKit(slug: string) {
  const record =
    slug.startsWith("post-") && (await findPublication(slug.slice(5)));
  if (record && record.unpublished) return undefined;
  return record ? publicDetails(record) : catalog.resolve(slug)?.details;
}
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const kit = await resolveKit((await params).slug);
  if (!kit) return { title: "Kit unavailable", robots: { index: false } };
  const title = kit.title + " · " + profile.name,
    description = kit.description;
  return {
    title,
    description,
    openGraph: { title, description, images: ["/castle1536.webp"] },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/castle1536.webp"],
    },
  };
}
export default async function Page({ params }: Props) {
  const kit = await resolveKit((await params).slug);
  if (!kit) notFound();
  return (
    <section className="detail">
      <h1>{kit.title}</h1>
      {kit.description && <p>{kit.description}</p>}
      <Action kit={kit} />
      <Link href="/">← Find another kit</Link>
    </section>
  );
}
