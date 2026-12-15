import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const cookie = "kabir_studio";
const lifetime = 8 * 60 * 60;
const password = () => process.env.STUDIO_PASSWORD;
export const loginReady = () => (password()?.length ?? 0) >= 16;

function equal(a: string, b: string) {
  return timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest(),
  );
}
function signature(expires: string) {
  return createHmac("sha256", password()!)
    .update("kabir-studio:" + expires)
    .digest("hex");
}
export async function signedIn() {
  if (!loginReady()) return false;
  const [expires, hash] = (await cookies()).get(cookie)?.value.split(".") ?? [];
  return (
    !!hash && Number(expires) > Date.now() && equal(signature(expires), hash)
  );
}
export async function signIn(attempt: string) {
  if (!loginReady() || attempt.length > 256 || !equal(password()!, attempt))
    return false;
  const expires = String(Date.now() + lifetime * 1000);
  (await cookies()).set(cookie, expires + "." + signature(expires), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: lifetime,
  });
  return true;
}
export async function signOut() {
  (await cookies()).delete(cookie);
}
