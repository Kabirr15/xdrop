import test from "node:test";
import assert from "node:assert/strict";
import { parsePost, checkProfile, indexKits, unavailable } from "./index";
import { example, profile, kits } from "./catalog";
test("post IDs retain precision", () => {
  for (const url of [
    " https://x.com/A_b/status/1234567890123456789?x=1#part ",
    "http://www.twitter.com/a/status/1234567890123456789/video/1/",
    "mobile.twitter.com/i/web/status/1234567890123456789/photo/2",
    "www.x.com/user/status/1234567890123456789/",
  ])
    assert.equal(parsePost(url).id, "1234567890123456789");
});
test("rejects malformed and unrelated URLs", () => {
  for (const url of [
    "x.com.fake/a/status/1",
    "https://user@x.com/a/status/1",
    "https://x.com:888/a/status/1",
    "ftp://x.com/a/status/1",
    "x.com/status/12",
    "x.com/a/status/12a",
    "x.com/a/status/0",
    "x.com/a/status/1/../2",
    "x.com/a/status/1" + " ".repeat(2048),
    null,
  ])
    assert.ok(parsePost(url).error);
  assert.match(parsePost("t.co/abc").error!, /short link/);
});
test("profile and catalog integrity", () => {
  checkProfile(profile);
  checkProfile({
    name: "Test",
    x: "https://x.com/test",
    instagram: "https://instagram.com/test",
  });
  assert.throws(() =>
    checkProfile({ name: "Test", x: "https://x.com.fake/test" }),
  );
  indexKits(kits, () => undefined);
  assert.throws(() =>
    indexKits([example, { ...example, slug: "other" }], () => undefined),
  );
});
test("only public fields returned and aliases map to same target", () => {
  const db = indexKits([example], () => "https://example.org/private");
  for (const url of example.posts) {
    const match = db.lookup(url);
    assert.equal(match.kit?.slug, "example");
    assert.ok(!JSON.stringify(match).includes("private"));
  }
  assert.equal(db.lookup("x.com/a/status/111").status, 404);
  assert.equal(db.resolve("example")?.target, "https://example.org/private");
  assert.equal(db.resolve("other"), undefined);
});
test("disabled and broken destinations stay unavailable", () => {
  for (const target of [
    undefined,
    "javascript:void(0)",
    "http://example.org",
    "https://name@example.org",
    "https://example.org:998",
  ]) {
    const db = indexKits([example], () => target);
    assert.equal(db.lookup(example.posts[0]).error, unavailable);
    assert.equal(db.resolve("example"), undefined);
  }
  assert.equal(
    indexKits(
      [{ ...example, active: false }],
      () => "https://example.org",
    ).resolve("example"),
    undefined,
  );
});
