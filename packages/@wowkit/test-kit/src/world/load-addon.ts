// Loads the built addon as the game does: every Lua file its TOC lists, in order (the libraries it ships, then its own),
// each run with (addonName, addonTable). Without a TOC beside it, the addon's file alone. An XML file (embeds.xml) it
// cannot read: list the Lua files themselves.
import { config } from "../config";
import { clearGlobal } from "./define";

/** The files the TOC beside the addon's file lists, as paths; undefined when there is no TOC. */
function listTocFiles(addonPath: string): string[] | undefined {
    const [folder] = string.match(addonPath, "^(.*[/\\])[^/\\]+$");
    const [file] = io.open(`${folder ?? ""}${config.addonName}.toc`, "r");
    if (file === undefined) return undefined;
    const paths: string[] = [];
    for (const [line] of file.lines()) {
        const [entry] = string.match(line, "^%s*([^#%s][^\r]-)%s*$");
        if (entry === undefined) continue;
        if (string.match(entry, "%.lua$")[0] === undefined) throw new Error(`the TOC lists "${entry}": the tests load only Lua files`);
        paths.push(`${folder ?? ""}${string.gsub(entry, "\\", "/")[0]}`);
    }
    file.close();
    return paths;
}

export function loadAddon(): void {
    // The libraries of the earlier world: each world loads its own, as after a reload
    clearGlobal("LibStub");
    const addonTable = {};
    for (const path of listTocFiles(config.addonPath) ?? [config.addonPath]) {
        const [chunk, error] = loadfile(path);
        if (chunk === undefined) throw new Error(`cannot load "${path}": ${error}`);
        (chunk as (...args: unknown[]) => unknown)(config.addonName, addonTable);
    }
}
