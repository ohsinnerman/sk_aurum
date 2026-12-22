#!/usr/bin/env node
// Stops `cf:deploy` when the build-time addresses are missing. Next.js bakes NEXT_PUBLIC_* (and API_URL for the
// first render) into the build, so deploying from a terminal where they were not exported ships a site that links to
// localhost and shows the bundled fallback content without photos. See docs/DEPLOYMENT.md, "5. Website".
const required = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_API_URL",
  "API_URL",
  "NEXT_PUBLIC_MEDIA_URL",
];

const problems = [];
for (const name of required) {
  const value = (process.env[name] ?? "").trim();
  if (!value) {
    problems.push(`${name} is not set`);
    continue;
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    problems.push(`${name} is not a valid URL: ${value}`);
    continue;
  }
  if (url.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
    problems.push(`${name} must be the live https address, not ${value}`);
  }
}

if (problems.length > 0) {
  console.error(
    "Deploy stopped: the website's build-time addresses are not set in this terminal.\n",
  );
  for (const p of problems) console.error(`  - ${p}`);
  console.error(
    "\nExport them first (same terminal), then run the deploy again. See docs/DEPLOYMENT.md, section 5.",
  );
  process.exit(1);
}
console.log("Build-time addresses OK:");
for (const name of required) console.log(`  ${name}=${process.env[name]}`);
