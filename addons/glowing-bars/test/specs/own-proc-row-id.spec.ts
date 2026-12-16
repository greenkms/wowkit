// Another spell's ID typed in a proc row of the player's own (the proc rules on): that row goes to the spell, and nothing else
// changes. An ID typed in a built-in spell's row is a fix of the spell's ID, the same on every tab.
import { createWorld, describe, expect, it, learnSpell, playAs, WARRIOR, type SpellDefinition, type World } from "@wowkit/test-kit";
import { findLabelOnTab, showTab, toggleTable } from "./table.helpers";

const describeSpell = (id: number, name: string): SpellDefinition => ({ id, name, rank: 0, icon: 1, cooldownSeconds: 60, isHelpful: true });
const BLOODRAGE = describeSpell(2687, "Bloodrage");
const STUDY = describeSpell(9000001, "Alpha Study");
const OVERPOWER = describeSpell(7384, "Overpower");
const RULE_SETS = [{ conditions: [{ type: "usable" }] }];

interface OwnRow {
    id: string;
    spellId: number;
    name?: string;
    ruleSets: unknown[];
}
const describeRow = (id: string, spellId: number, name?: string): OwnRow => ({ id, spellId, name, ruleSets: RULE_SETS });

/** A warrior with the spells on buttons 1 to 3 and these rows of their own, the table open with its Spell ID column. */
function openTable(own: OwnRow[], saved: Record<string, unknown> = {}): World {
    const world = createWorld(
        (state) => {
            playAs(state, WARRIOR);
            [BLOODRAGE, STUDY, OVERPOWER].forEach((spell, index) => {
                learnSpell(state, spell);
                state.bars[index + 1] = spell.id;
            });
        },
        {
            shouldUseProcRules: true,
            isTableAdvanced: true,
            procRows: { own, changed: {}, deleted: {}, isConverted: true },
            ...saved,
        },
    );
    world.advance(1);
    toggleTable();
    return world;
}

/** Types the ID in the row with this label on the Procs tab, which shows `shownId`. */
function typeId(world: World, label: string, shownId: number, id: number): void {
    showTab(world, "Procs");
    const row = findLabelOnTab(world, label)!.parent;
    const box = world.frames.find((frame) => frame.parent === row && frame.frameType === "EditBox" && frame.text === `${shownId}`)!;
    box.text = `${id}`;
    box.scripts.OnEditFocusLost!(box);
}

function isListed(world: World, tab: string, label: string): boolean {
    showTab(world, tab);
    return findLabelOnTab(world, label) !== undefined;
}

const readOwn = (world: World) => (world.getSavedSettings()!.procRows as { own: OwnRow[] }).own.map((row) => row.spellId);
const readFixes = (world: World) => world.getSavedSettings()!.idOverrides;

describe("another spell's ID typed in a proc row of the player's own", () => {
    for (const name of ["", "mine"]) {
        const suffix = name === "" ? "" : ` (${name})`;
        it(`moves the row${suffix} alone: the old spell keeps its Cooldowns row and glows no more by the rule`, () => {
            const world = openTable([describeRow("own.1", BLOODRAGE.id, name === "" ? undefined : name)]);
            typeId(world, `${BLOODRAGE.name}${suffix}`, BLOODRAGE.id, STUDY.id);
            expect([readOwn(world), readFixes(world)]).toEqual([[STUDY.id], {}]);
            expect([isListed(world, "Procs", `${BLOODRAGE.name}${suffix}`), isListed(world, "Procs", `${STUDY.name}${suffix}`)]).toEqual([
                false,
                true,
            ]);
            expect([isListed(world, "Cooldowns", BLOODRAGE.name), isListed(world, "Cooldowns", STUDY.name)]).toEqual([true, false]);
            toggleTable();
            world.advance(1);
            expect([world.glowsOn(1), world.glowsOn(2)]).toEqual([0, 1]);
        });
    }

    for (const name of ["", "mine"]) {
        const suffix = name === "" ? "" : ` (${name})`;
        const buildSwitchKey = (spell: SpellDefinition) => (name === "" ? `proc:${spell.id}` : `group:${spell.name}:${name}`);
        const buildLookKey = (spell: SpellDefinition) => `proc:${spell.name}${suffix}`;
        for (const target of [STUDY, { ...BLOODRAGE, id: 9000011, rank: 2 }]) {
            const place = target.name === BLOODRAGE.name ? "another rank" : "another spell";
            it(`takes the look and the switch of the row${suffix} along to ${place}`, () => {
                const look = { color: [1, 0, 0] };
                const world = openTable([describeRow("own.1", BLOODRAGE.id, name === "" ? undefined : name)], {
                    enabledSpells: { [buildSwitchKey(BLOODRAGE)]: false },
                    areTabSwitchesSplit: true,
                    spellStyles: { [buildLookKey(BLOODRAGE)]: look },
                });
                learnSpell(world.state, target);
                typeId(world, `${BLOODRAGE.name}${suffix}`, BLOODRAGE.id, target.id);
                const saved = world.getSavedSettings()! as Record<string, Record<string, unknown>>;
                expect(readOwn(world)).toEqual([target.id]);
                expect(saved.enabledSpells![buildSwitchKey(target)]).toBe(false);
                expect(saved.spellStyles![buildLookKey(target)]).toEqual(look);
                if (target.name !== BLOODRAGE.name) expect(saved.spellStyles![buildLookKey(BLOODRAGE)]).toBeUndefined();
                world.advance(1);
                expect([world.glowsOn(1), world.glowsOn(2)]).toEqual([0, 0]);
            });
        }
    }

    it("is refused where that spell has a row of the same name, and changes nothing", () => {
        const world = openTable([describeRow("own.1", BLOODRAGE.id, "mine"), describeRow("own.2", STUDY.id, "mine")]);
        typeId(world, `${BLOODRAGE.name} (mine)`, BLOODRAGE.id, STUDY.id);
        expect([readOwn(world), readFixes(world)]).toEqual([[BLOODRAGE.id, STUDY.id], {}]);
        expect(world.notice()).toContain("This spell has a row of that name already.");
    });

    it("puts a named row beside the spell's row of no name, as the add row can", () => {
        const world = openTable([describeRow("own.1", BLOODRAGE.id, "mine")]);
        typeId(world, `${BLOODRAGE.name} (mine)`, BLOODRAGE.id, OVERPOWER.id);
        expect(readOwn(world)).toEqual([OVERPOWER.id]);
        expect([isListed(world, "Procs", `${OVERPOWER.name} (mine)`), isListed(world, "Procs", OVERPOWER.name)]).toEqual([true, true]);
    });

    it("takes back an ID fixed for the spell by such a row before, with the spell's own ID typed", () => {
        const world = openTable([describeRow("own.1", BLOODRAGE.id, "mine")], { idOverrides: { [`${BLOODRAGE.id}`]: STUDY.id } });
        expect(isListed(world, "Cooldowns", BLOODRAGE.name)).toBe(false);
        typeId(world, `${STUDY.name} (mine)`, STUDY.id, BLOODRAGE.id);
        expect([readOwn(world), readFixes(world)]).toEqual([[BLOODRAGE.id], {}]);
        expect(isListed(world, "Cooldowns", BLOODRAGE.name)).toBe(true);
    });
});

describe("another ID typed in a built-in spell's row on the Procs tab", () => {
    it("still fixes the spell's ID", () => {
        const world = openTable([]);
        typeId(world, OVERPOWER.name, OVERPOWER.id, STUDY.id);
        expect([readOwn(world), readFixes(world)]).toEqual([[], { [`${OVERPOWER.id}`]: STUDY.id }]);
    });
});
