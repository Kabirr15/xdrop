import Link from "next/link";
import { loginReady, signedIn } from "../../lib/studio-session";
import { listPublications, storageReady } from "../../lib/published";
import { LoginForm, PublishForm } from "./forms";
import { ResourceLibrary } from "./library";
import { logout } from "./actions";

export const metadata = {
  title: "Publisher Studio",
  robots: { index: false, follow: false },
};

export default async function Studio() {
  const authenticated = await signedIn();
  const ready = storageReady();
  const entries =
    authenticated && ready ? await listPublications().catch(() => null) : null;

  return (
    <section
      className={authenticated && ready ? "studio studio-workspace" : "studio"}
    >
      <div className="studio-top">
        <Link href="/">← Visitor preview</Link>
        {authenticated && (
          <form action={logout}>
            <button className="studio-signout">Sign out</button>
          </form>
        )}
      </div>
      <h1>Publisher Studio</h1>
      {!loginReady() ? (
        <p>
          Set STUDIO_PASSWORD to a strong password of at least 16 characters to
          enable sign-in.
        </p>
      ) : authenticated ? (
        ready ? (
          <>
            <p className="studio-intro">
              Publish a resource or manage the ones you’ve shared.
            </p>
            {entries && (
              <a
                className="studio-library-jump"
                href="#resource-library-heading"
              >
                Go to resource library ↓
              </a>
            )}
            <div className="studio-columns">
              <section
                className="studio-publish"
                aria-labelledby="publish-heading"
              >
                <h2 id="publish-heading">Publish a resource</h2>
                <PublishForm />
              </section>
              {entries ? (
                <ResourceLibrary entries={entries} />
              ) : (
                <section
                  className="studio-library"
                  aria-label="Resource library"
                >
                  <h2>Resource library</h2>
                  <p role="alert">
                    Couldn’t load your resources. Refresh the page to try again.
                  </p>
                </section>
              )}
            </div>
          </>
        ) : (
          <p>Connect a private Vercel Blob store to enable publishing.</p>
        )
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
