import Link from "next/link";
import { loginReady, signedIn } from "../../lib/studio-session";
import { storageReady } from "../../lib/published";
import { LoginForm, PublishForm } from "./forms";

export const metadata = {
  title: "Publisher Studio",
  robots: { index: false, follow: false },
};
export default async function Studio() {
  const authenticated = await signedIn();
  return (
    <section className="studio">
      <Link href="/">← Visitor preview</Link>
      <h1>Publisher Studio</h1>
      {!loginReady() ? (
        <p>
          Set STUDIO_PASSWORD to a strong password of at least 16 characters to
          enable sign-in.
        </p>
      ) : authenticated ? (
        <>
          <p>
            Attach a resource to a post. Anyone with the post link or resource
            page can open it.
          </p>
          {storageReady() ? (
            <PublishForm />
          ) : (
            <p>Connect a private Vercel Blob store to enable publishing.</p>
          )}
        </>
      ) : (
        <>
          <p>
            Sign in to upload a resource and link it to a post on X (formerly
            Twitter).
          </p>
          <LoginForm />
        </>
      )}
    </section>
  );
}
