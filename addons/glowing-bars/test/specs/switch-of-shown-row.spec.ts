// One spell the addon knows in two ways, shown as one row of the table: a spell the player added that is built in as well (by
// the same ID, or another rank), a proc added by its ID with a rule row on another rank, a buff whose ID the player fixed.
// The Enabled box of the row shown is the one the glow goes by.
import {
    createWorld,
    describe,
    expect,
    HUNTER,
    it,
    learnSpell,
    MAGE,
    playAs,
    SHAMAN,
    WARRIOR,
    type CharacterClass,
    type SpellDefinition,
    type World,
} from "@wowkit/test-kit";
import { findLabelOnTab, showTab, switchInTable, toggleTable } from "./table.helpers";

const WARLOCK: CharacterClass = { name: "Warlock", token: "WARLOCK", id: 9 };

/** The weapon buff asks for a weapon. */
const MAIN_HAND = 16;
/** Another rank of each spell here, as the player's client knows it. */
const OTHER_RANK = 9000011;
const USABLE = { conditions: [{ type: "usable" }] };

interface Known {
    playable: CharacterClass;
    spell: Pick<SpellDefinition, "id" | "name" | "cooldownSeconds">;
    tab: string;
    reminderType: string;
}

const SHOUT: Known = { playable: WARRIOR, spell: { id: 6673, name: "Battle Shout" }, tab: "Buffs", reminderType: "missingBuff" };
const INTELLECT: Known = { playable: MAGE, spell: { id: 1459, name: "Arcane Intellect" }, tab: "Buffs", reminderType: "missingBuff" };
const HERBS: Known = { playable: HUNTER, spell: { id: 2383, name: "Find Herbs" }, tab: "Buffs", reminderType: "missingTracking" };
const ROCKBITER: Known = { playable: SHAMAN, spell: { id: 8017, name: "Rockbiter Weapon" }, tab: "Buffs", reminderType: "weaponBuff" };
const BLOODRAGE: Known = {
    playable: WARRIOR,
    spell: { id: 2687, name: "Bloodrage", cooldownSeconds: 60 },
    tab: "Cooldowns",
    reminderType: "readyCooldown",
};
const OVERPOWER: Known = { playable: WARRIOR, spell: { id: 7384, name: "Overpower" }, tab: "Procs", reminderType: "proc" };
const STUDY: Known = { playable: WARRIOR, spell: { id: 9000001, name: "Alpha Study" }, tab: "Procs", reminderType: "proc" };

/** A player who knows the spell in two ranks, on buttons 1 and 2. */
function createPlayer({ playable, spell }: Known, saved: Record<string, unknown>): World {
    const world = createWorld((state) => {
        playAs(state, playable);
        [spell.id, OTHER_RANK].forEach((id, index) => {
            learnSpell(state, { ...spell, id, rank: index + 1, icon: 1, isHelpful: true });
            state.bars[index + 1] = id;
        });
        state.isInCombat = spell.cooldownSeconds !== undefined;
        state.equippedItems[MAIN_HAND] = 1234;
    }, saved);
    world.advance(1);
    return world;
}

/** The glows on both buttons; of a cooldown, as it comes back. */
function readGlows(world: World, { spell }: Known): number[] {
    if (spell.cooldownSeconds !== undefined) {
        for (const id of [spell.id, OTHER_RANK]) world.state.cooldowns[id] = { start: 0, duration: 99999 };
        world.advance(0.5);
        for (const id of [spell.id, OTHER_RANK]) world.state.cooldowns[id] = undefined;
    }
    world.advance(1);
    return [world.glowsOn(1), world.glowsOn(2)];
}

function switchRow(world: World, { tab, spell }: Known, isOn: boolean): void {
    toggleTable();
    showTab(world, tab);
    switchInTable(world, spell.name, isOn);
    toggleTable();
}

function isShownOn(world: World, { tab, spell }: Known): boolean | undefined {
    toggleTable();
    showTab(world, tab);
    const row = findLabelOnTab(world, spell.name)!.parent;
    const enabled = world.frames.filter((frame) => frame.parent === row && frame.frameType === "CheckButton")[1]!;
    toggleTable();
    return enabled.isChecked;
}

/** The row goes dark by its Enabled box, and glows by it again. */
function expectSwitched(known: Known, saved: Record<string, unknown>): void {
    const world = createPlayer(known, saved);
    expect(readGlows(world, known)).toEqual([1, 1]);
    switchRow(world, known, false);
    world.advance(8);
    expect(readGlows(world, known)).toEqual([0, 0]);
    switchRow(world, known, true);
    expect(readGlows(world, known)).toEqual([1, 1]);
}

describe("the Enabled box of a spell both built in and added by the player", () => {
    for (const known of [SHOUT, INTELLECT, HERBS, ROCKBITER, BLOODRAGE, OVERPOWER]) {
        for (const id of [known.spell.id, OTHER_RANK]) {
            const rank = id === OTHER_RANK ? "another rank" : "the same ID";
            it(`switches the glow of ${known.spell.name}, added by ${rank}`, () =>
                expectSwitched(known, { addedSpells: [{ id, reminderType: known.reminderType }] }));
        }
    }
});

describe("a buff added by the player and switched off before it was built in", () => {
    it("stays dark: Unending Breath on land, which the built-in one asks for in the water only", () => {
        const breath: Known = { ...SHOUT, playable: WARLOCK, spell: { id: 5697, name: "Unending Breath" } };
        const addedSpells = [{ id: breath.spell.id, reminderType: "missingBuff" }];
        expect(readGlows(createPlayer(breath, { addedSpells }), breath)).toEqual([1, 1]);
        const enabledSpells = { [`${breath.spell.id}`]: false };
        expect(readGlows(createPlayer(breath, { addedSpells, enabledSpells }), breath)).toEqual([0, 0]);
    });
});

describe("the Enabled box of a proc added by its ID with a rule row on another rank", () => {
    const own = [{ id: "own.1", spellId: STUDY.spell.id, ruleSets: [USABLE] }];
    const SAVED = {
        shouldUseProcRules: true,
        addedSpells: [{ id: OTHER_RANK, reminderType: "proc" }],
        procRows: { own, changed: {}, deleted: {}, isConverted: true },
    };

    it("switches the glow", () => expectSwitched(STUDY, SAVED));

    it("says off where the rule row was switched off before each tab had its own switches, and switches it on", () => {
        const world = createPlayer(STUDY, { ...SAVED, enabledSpells: { [`${STUDY.spell.id}`]: false } });
        expect([readGlows(world, STUDY), isShownOn(world, STUDY)]).toEqual([[0, 0], false]);
        switchRow(world, STUDY, true);
        expect([readGlows(world, STUDY), isShownOn(world, STUDY)]).toEqual([[1, 1], true]);
    });

    it("switches a named row on another rank too", () => {
        const named = { id: "own.2", spellId: OTHER_RANK, name: "mine", ruleSets: [USABLE] };
        const world = createPlayer(STUDY, { ...SAVED, addedSpells: [], procRows: { ...SAVED.procRows, own: [...own, named] } });
        switchRow(world, STUDY, false);
        expect(readGlows(world, STUDY)).toEqual([0, 0]);
    });
});

describe("a proc's switch left on another rank than its own row's", () => {
    it("leaves a named row glowing that the table shows as on, its own row's rule sets off", () => {
        const plain = { id: "own.1", spellId: STUDY.spell.id, ruleSets: [{ ...USABLE, isOff: true }] };
        const named = { id: "own.2", spellId: OTHER_RANK, name: "mine", ruleSets: [USABLE] };
        const procRows = { own: [plain, named], changed: {}, deleted: {}, isConverted: true };
        const enabledSpells = { [`proc:${OTHER_RANK}`]: false };
        const world = createPlayer(STUDY, { shouldUseProcRules: true, areTabSwitchesSplit: true, procRows, enabledSpells });
        expect([readGlows(world, STUDY), isShownOn(world, STUDY)]).toEqual([[1, 1], true]);
        switchRow(world, STUDY, false);
        expect(readGlows(world, STUDY)).toEqual([0, 0]);
    });
});

describe("the Enabled box of a class buff with an ID the player fixed", () => {
    it("switches the glow", () => {
        const fixed: Known = { ...SHOUT, spell: { id: 9000001, name: "New Shout" } };
        expectSwitched(fixed, { idOverrides: { [`${SHOUT.spell.id}`]: fixed.spell.id } });
    });
});
