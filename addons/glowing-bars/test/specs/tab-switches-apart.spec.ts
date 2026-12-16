// A spell with rows on two tabs of the table (Recklessness, a cooldown, with a proc rule of the player's on it): each tab
// lists it, and each row has its own switch. What one spell's single switch had off before starts off on every tab, once.
// The add row refuses a spell only where its tab lists it already; one added on two tabs is two rows that go their own way.
import {
    createWorld,
    describe,
    expect,
    it,
    learnSpell,
    playAs,
    WARRIOR,
    type FakeFrame,
    type SpellDefinition,
    type World,
} from "@wowkit/test-kit";
import {
    findAddRowOf,
    findLabelOnTab,
    RECKLESSNESS,
    setUpWarrior,
    showTab,
    switchInTable,
    toggleTable,
    useAndRecoverRecklessness,
} from "./table.helpers";

/** Recklessness's row of the player's: it glows while the game calls the spell usable. */
const OWN_ROW = { id: "own.1", spellId: RECKLESSNESS.id, ruleSets: [{ conditions: [{ type: "usable" }] }] };
const PROC_ROWS = { own: [OWN_ROW], changed: {}, deleted: {}, isConverted: true };
const RECKLESSNESS_BUTTON = 2;

/** A warrior in a fight with Recklessness on a button, a rule of theirs on it, the rules on. */
function createWarrior(saved: Record<string, unknown> = {}): World {
    const world = createWorld(setUpWarrior, { shouldUseProcRules: true, procRows: PROC_ROWS, ...saved });
    world.advance(1);
    return world;
}

/** Switches Recklessness's row on this tab of the table. */
function switchOnTab(world: World, tab: string, isOn: boolean): void {
    showTab(world, tab);
    switchInTable(world, RECKLESSNESS.name, isOn);
    world.advance(1);
}

/** The switches saved, but those of the built-in item rows offered on the Procs tab (see proc-rows-built-in-items.spec.ts). */
function readSwitches(world: World): Record<string, boolean | undefined> {
    const switches: Record<string, boolean | undefined> = {};
    for (const [key, value] of Object.entries(world.getSavedSettings()!.enabledSpells as Record<string, boolean | undefined>)) {
        if (!key.startsWith("group:item:")) switches[key] = value;
    }
    return switches;
}

describe("a cooldown with a proc rule of the player's", () => {
    it("has a row on the Cooldowns tab and one on the Procs tab", () => {
        const world = createWarrior();
        toggleTable();
        showTab(world, "Cooldowns");
        expect(findLabelOnTab(world, RECKLESSNESS.name)).toBeDefined();
        showTab(world, "Procs");
        expect(findLabelOnTab(world, RECKLESSNESS.name)).toBeDefined();
    });

    it("keeps glowing by its rule with its Cooldowns row switched off", () => {
        const world = createWarrior();
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(1);
        toggleTable();
        switchOnTab(world, "Cooldowns", false);
        expect(readSwitches(world)).toEqual({ [`${RECKLESSNESS.id}`]: false });
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(1);
    });

    it("stops glowing by its rule with its Procs row switched off, and still glows once ready", () => {
        const world = createWarrior();
        toggleTable();
        switchOnTab(world, "Procs", false);
        expect(readSwitches(world)).toEqual({ [`proc:${RECKLESSNESS.id}`]: false });
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(0);
        useAndRecoverRecklessness(world);
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(1);
    });

    it("starts off on every tab where its one switch was off, once", () => {
        const world = createWarrior({ enabledSpells: { [`${RECKLESSNESS.id}`]: false } });
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(0);
        expect(readSwitches(world)[`proc:${RECKLESSNESS.id}`]).toBe(false);
        toggleTable();
        switchOnTab(world, "Procs", true);
        expect(world.glowsOn(RECKLESSNESS_BUTTON)).toBe(1);
        const again = createWarrior(world.getSavedSettings()!);
        expect(again.glowsOn(RECKLESSNESS_BUTTON)).toBe(1);
        expect(readSwitches(again)[`${RECKLESSNESS.id}`]).toBe(false);
    });
});

describe("a cooldown added in the table's add row", () => {
    function add(world: World, tab: string, reminderType: string): void {
        const { box, reminderType: typeButton, add: addButton } = findAddRowOf(world, tab);
        world.pickFromMenu(typeButton, reminderType);
        box.text = `${RECKLESSNESS.id}`;
        addButton.scripts.OnClick!(addButton);
    }

    it("can be added as a proc beside its Cooldowns row, but not as a second cooldown", () => {
        const world = createWarrior({ shouldUseProcRules: false, procRows: undefined });
        toggleTable();
        add(world, "Procs", "Proc");
        expect(world.getSavedSettings()?.addedSpells).toEqual([{ id: RECKLESSNESS.id, reminderType: "proc" }]);
        add(world, "Cooldowns", "Utility cooldown");
        expect(world.notice()).toContain("Recklessness is already in the list.");
        expect(world.getSavedSettings()?.addedSpells).toEqual([{ id: RECKLESSNESS.id, reminderType: "proc" }]);
    });
});

describe("a spell added on two tabs of the table", () => {
    const STUDY: SpellDefinition = { id: 1225469, name: "Dedicated Study", rank: 0, icon: 133741, cooldownSeconds: 82800 };
    const OTHER: SpellDefinition = { id: 1225470, name: "Other Study", rank: 0, icon: 133741, cooldownSeconds: 82800 };
    const AS_UTILITY = { id: STUDY.id, reminderType: "utilityCooldown" };
    const AS_BUFF = { id: STUDY.id, reminderType: "missingBuff" };

    /** A warrior who knows both spells, the table open on its Advanced view (with the Spell ID column). */
    function openWith(addedSpells: unknown[]): World {
        const world = createWorld(
            (state) => {
                playAs(state, WARRIOR);
                learnSpell(state, STUDY);
                learnSpell(state, OTHER);
            },
            { addedSpells, isTableAdvanced: true },
        );
        world.advance(1);
        toggleTable();
        return world;
    }

    /** The widgets of the spell's row on this tab. */
    function listParts(world: World, tab: string): FakeFrame[] {
        showTab(world, tab);
        const row = findLabelOnTab(world, STUDY.name)!.parent;
        return world.frames.filter((frame) => frame.parent === row);
    }

    const readAdded = (world: World) => world.getSavedSettings()!.addedSpells;

    it("is kept as both types", () => {
        const world = openWith([]);
        for (const [tab, reminderType] of [
            ["Cooldowns", "Utility cooldown"],
            ["Buffs", "Missing buff"],
        ]) {
            const { box, reminderType: typeButton, add } = findAddRowOf(world, tab);
            world.pickFromMenu(typeButton, reminderType!);
            box.text = `${STUDY.id}`;
            add.scripts.OnClick!(add);
        }
        expect(readAdded(world)).toEqual([AS_UTILITY, AS_BUFF]);
    });

    it("loses only the row whose X is clicked", () => {
        const world = openWith([AS_UTILITY, AS_BUFF]);
        const remove = listParts(world, "Buffs").find((frame) => frame.text === "X" && frame.isShown)!;
        remove.scripts.OnClick!(remove);
        expect(readAdded(world)).toEqual([AS_UTILITY]);
    });

    it("takes another ID only on the row it is typed in", () => {
        const world = openWith([AS_UTILITY, AS_BUFF]);
        const box = listParts(world, "Buffs").find((frame) => frame.frameType === "EditBox" && frame.text === `${STUDY.id}`)!;
        box.text = `${OTHER.id}`;
        box.scripts.OnEditFocusLost!(box);
        expect(readAdded(world)).toEqual([AS_UTILITY, { id: OTHER.id, reminderType: "missingBuff" }]);
    });
});
