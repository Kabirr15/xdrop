export type Profile = {
  name: string;
  headline?: string;
  intro?: string;
  portrait?: `/${string}`;
  x?: string;
  instagram?: string;
};
export const siteName = "XDrop";
export const profile: Profile = { name: "Kabir Taj" };

export type Kit = {
  slug: string;
  title: string;
  description: string;
  active: boolean;
  posts: string[];
  kind: "external" | "file";
  setting: `KIT_${string}_URL`;
};
export const kits: Kit[] = [];
export const example: Kit = {
  slug: "example",
  title: "Example kit",
  description: "A sample resource to test the journey from post to kit.",
  active: true,
  posts: [
    "https://x.com/example/status/1234567890123456789",
    "https://twitter.com/example/status/12345",
  ],
  kind: "external",
  setting: "KIT_EXAMPLE_URL",
};
