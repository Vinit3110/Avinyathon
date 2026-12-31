import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { resolve } from "node:path";

// Build in a fresh directory with no production bindings or local credentials.
mkdirSync(".wrangler", { recursive: true });
const root = mkdtempSync(".wrangler/staging-");
const config = readFileSync("staging/wrangler.toml", "utf8");
if (!config.includes('name = "kbt-avinyathon-staging"') ||
    !config.includes('database_id = "a072572b-b9cd-4865-a788-0b7dc31187a8"') ||
    !config.includes('id = "ea5b38d865f84e0a9233455b044ab7a0"') ||
    /96684e5d|09b191ad|avinyathon-2027/.test(config)) throw Error("Check staging bindings");
writeFileSync(root + "/wrangler.toml",config);
for (const dir of ["functions","server","src/lib","src/visits/responses.js"]) cpSync(dir, root + "/" + dir,{recursive:true});
cpSync("staging/gate.js",root + "/functions/_middleware.js");
await build({mode:"staging", build:{outDir:resolve(root,"dist")}});
writeFileSync(root + "/dist/_routes.json", JSON.stringify({version:1,include:["/*"],exclude:[]}));
writeFileSync(root + "/dist/robots.txt","User-agent: *\nDisallow: /\n");
console.log("Staging directory", root);
