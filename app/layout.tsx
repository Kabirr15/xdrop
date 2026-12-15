import { Snowfall } from "../components/effects";
import "@fontsource/vt323/latin-400.css";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { profile, siteName } from "../lib/catalog";
import "../lib/server";
import Image from "next/image";
import Link from "next/link";
const origin =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "http://localhost:3000");
export const metadata = {
  metadataBase: new URL(origin),
  title: siteName + " · " + profile.name,
  description:
    "Paste a post link from X (formerly Twitter) to get the resource shared by " +
    profile.name +
    ".",
  openGraph: { images: ["/castle1536.webp"] },
};
const links = [
  ["X (formerly Twitter)", profile.x],
  ["Instagram", profile.instagram],
].filter(([, url]) => url);
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.className}>
      <body>
        <div className="overflow-x-clip">
          <div className="wrap">
            <Snowfall />
            <header>
              <Link href="/" className="flex items-center gap-3">
                {profile.portrait ? (
                  <Image
                    width={40}
                    height={40}
                    className="rounded-full grayscale object-cover size-10"
                    src={profile.portrait}
                    alt=""
                  />
                ) : null}
                {siteName}
              </Link>
            </header>
            <main>
              {children}
              <div aria-hidden className="art">
                <picture>
                  <source media="(max-width:639px)" srcSet="/castle800.webp" />
                  <Image
                    unoptimized
                    loading="eager"
                    src="/castle1536.webp"
                    alt=""
                    width="1536"
                    height="1024"
                  />
                </picture>
              </div>
            </main>
            {!!links.length && (
              <nav aria-label="Social profiles">
                <span>Follow {profile.name}</span>
                {links.map(([name, url]) => (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {name} ↗
                  </a>
                ))}
              </nav>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
