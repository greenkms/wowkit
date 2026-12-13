// Fetches the Lua libraries the addons ship (LibDBIcon-1.0 and what it needs) at the tag pinned in package.json, into each
// addon's addon/Libs/, with a README of their versions and licenses. The files are committed: a build needs no network.
//   node scripts/fetch-wow-libraries.ts            -> fetch the pinned tag
//   node scripts/fetch-wow-libraries.ts --latest   -> move the pin to the newest tag, and fetch it
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ROOT, ROOT_PACKAGE_JSON } from "./lib/paths.ts";

interface WowLibraries {
    /** The library's repository on WowAce (Subversion, read over plain HTTPS). */
    repository: string;
    tag: string;
    /** The addons that ship them, as paths from the root. */
    addons: string[];
}

interface Library {
    /** Its file, as a path in the tag. */
    file: string;
    /** Finds its version (LibStub's minor) in the file. */
    version: RegExp;
    license: string;
}

/** LibDBIcon's tags carry the three it needs too, in the order the game has to load them. */
const LIBRARIES: Library[] = [
    { file: "LibStub/LibStub.lua", version: /LIBSTUB_MINOR = "LibStub", (\d+)/, license: "Public domain (its header)" },
    {
        file: "CallbackHandler-1.0/CallbackHandler-1.0.lua",
        version: /"CallbackHandler-1\.0", (\d+)/,
        license: "BSD-2.0 (its TOC, by the Ace3 Development Team)",
    },
    {
        file: "LibDataBroker-1.1/LibDataBroker-1.1.lua",
        version: /NewLibrary\("LibDataBroker-1\.1", (\d+)\)/,
        license: "None stated (tekkub/libdatabroker-1-1 has no license file)",
    },
    {
        file: "LibDBIcon-1.0/LibDBIcon-1.0.lua",
        version: /DBICON10_MINOR = (\d+)/,
        license: "All Rights Reserved (its TOC, by Funkeh), made to be shipped inside addons",
    },
];

const REQUEST = { headers: { "User-Agent": "wowkit-fetch-libraries" } };

async function fetchText(url: string): Promise<string> {
    const response = await fetch(url, REQUEST);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.text();
}

/** The newest tag that is a version (v12.1.2), by its numbers. */
async function findLatestTag(repository: string): Promise<string> {
    const listing = await fetchText(`${repository}/tags/`);
    const tags = [...listing.matchAll(/href="(v\d+(?:\.\d+)*)\/"/g)].map((match) => match[1]!);
    const numbers = (tag: string) => tag.slice(1).split(".").map(Number);
    tags.sort((a, b) => {
        const [left, right] = [numbers(a), numbers(b)];
        for (let i = 0; i < Math.max(left.length, right.length); i++) {
            const difference = (left[i] ?? 0) - (right[i] ?? 0);
            if (difference !== 0) return difference;
        }
        return 0;
    });
    const latest = tags.at(-1);
    if (latest === undefined) throw new Error(`${repository}/tags/ lists no version tag`);
    return latest;
}

function writeReadme(dir: string, source: WowLibraries, versions: string[]): void {
    const rows = LIBRARIES.map((library, i) => `| ${library.file.split("/")[0]} | ${versions[i]} | ${library.license} |`);
    const text = [
        "# Libraries",
        "",
        `Fetched by \`pnpm fetch:libs\` from ${source.repository}, tag ${source.tag}. Do not edit: fetch again.`,
        "These files keep their own authors' terms: the repository's MIT license does not cover them.",
        "",
        "| Library | Version | License |",
        "| --- | --- | --- |",
        ...rows,
        "",
    ].join("\n");
    writeFileSync(`${dir}/README.md`, text);
}

const packageText = readFileSync(ROOT_PACKAGE_JSON, "utf8");
const source = (JSON.parse(packageText) as { wowLibraries: WowLibraries }).wowLibraries;
if (process.argv.includes("--latest")) {
    const latest = await findLatestTag(source.repository);
    if (latest !== source.tag) {
        // Rewrite only the pinned tag so the rest of package.json keeps its formatting
        writeFileSync(ROOT_PACKAGE_JSON, packageText.replace(`"tag": "${source.tag}"`, `"tag": "${latest}"`));
        console.log(`Pinned tag moved from ${source.tag} to ${latest} in package.json.`);
        source.tag = latest;
    }
}

const texts = await Promise.all(LIBRARIES.map((library) => fetchText(`${source.repository}/tags/${source.tag}/${library.file}`)));
const versions = LIBRARIES.map((library, i) => texts[i]!.match(library.version)?.[1] ?? "unknown");
for (const addon of source.addons) {
    const dir = `${ROOT}${addon}/addon/Libs`;
    LIBRARIES.forEach((library, i) => {
        mkdirSync(`${dir}/${library.file.split("/")[0]}`, { recursive: true });
        writeFileSync(`${dir}/${library.file}`, texts[i]!);
    });
    writeReadme(dir, source, versions);
    console.log(`${addon}: ${LIBRARIES.map((library, i) => `${library.file.split("/")[0]} ${versions[i]}`).join(", ")}`);
}
console.log(`Tag ${source.tag}. Check the diff (git diff -- '*/addon/Libs'), then commit.`);
