// The switches of the rows of the table, kept in enabledSpells by the row's ID: each tab has its own, so a spell with rows on
// two tabs (a cooldown with a proc rule of its own, a spell added as a buff that is a cooldown too) is switched on each
// apart. The Cooldowns tab keeps the plain IDs it always had; the Buffs, Consumables and Procs tabs start theirs with a word
// of their own. A debuff's (Debuffs tab) and an old rank's (by name) were apart already.
import type { AddonSettings, ReminderType } from "./settings.interface";

/** The start of the switches of each tab that has its own; the Cooldowns tab's are the plain IDs. */
export const SWITCH_PREFIXES = { buffs: "buff:", consumables: "consumable:", procs: "proc:" } as const;

const TYPE_PREFIXES: { [reminderType in ReminderType]?: string } = {
    missingBuff: SWITCH_PREFIXES.buffs,
    weaponBuff: SWITCH_PREFIXES.buffs,
    missingSeal: SWITCH_PREFIXES.buffs,
    missingTracking: SWITCH_PREFIXES.buffs,
    totemGone: SWITCH_PREFIXES.buffs,
    lowReagent: SWITCH_PREFIXES.consumables,
    lowStock: SWITCH_PREFIXES.consumables,
    proc: SWITCH_PREFIXES.procs,
};

/** The switch of a row of this type, by its spell's ID, an item's key or a row's own ID ("proc:2687", "buff:20154"). */
export function buildSwitchKey(reminderType: ReminderType, id: number): string {
    return string.format("%s%d", TYPE_PREFIXES[reminderType] ?? "", id);
}

/** The switch of a row of no name on the Procs tab. */
export function buildProcSwitchKey(id: number): string {
    return buildSwitchKey("proc", id);
}

/**
 * A spell's switch was one for all its rows, on every tab: each tab has its own now. Each switched off starts off on every
 * tab, once, so nothing changes on the screen; the plain ones stay, the Cooldowns tab's, and an older build's.
 */
export function splitTabSwitches(values: Pick<AddonSettings, "enabledSpells" | "areTabSwitchesSplit">): void {
    if (values.areTabSwitchesSplit) return;
    values.areTabSwitchesSplit = true;
    if (type(values.enabledSpells) !== "table") values.enabledSpells = {};
    const switches = { ...values.enabledSpells };
    for (const [key, isOn] of pairs(values.enabledSpells)) {
        const id = tonumber(key);
        if (isOn !== false || id === undefined) continue;
        for (const [, prefix] of pairs(SWITCH_PREFIXES)) switches[string.format("%s%d", prefix, id)] ??= false;
    }
    values.enabledSpells = switches;
}
