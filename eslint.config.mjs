import next from "eslint-config-next/core-web-vitals";
const config = [
  ...next,
  { ignores: [".review/**", ".next/**", "next-env.d.ts"] },
  { files: ["particles/Particles.tsx"], rules: { "react-hooks/refs": "off" } },
];

export default config;
