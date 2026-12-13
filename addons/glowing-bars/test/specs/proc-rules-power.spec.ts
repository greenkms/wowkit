// The energy and rage of the proc rules (beta, #120): "My rage below 30", "My energy 40 or more", as the words say. Out of a
// fight the addon compares the number; in one, a gate the game drives does. Only while the player's bar shows it: never for
// a class with none of it, which the editor greys, and a druid's only in the form that has it.
import {
    createWorld,
    describe,
    DRUID,
    expect,
    it,
    learnSpell,
    playAs,
    POWER,
    WARRIOR,
    type CharacterClass,
    type SpellDefinition,
    type World,
} from "@wowkit/test-kit";
import { toggleTable } from "./table.helpers";
import { listEditorLines, listLines, openProcs, openWindow } from "./proc-row-window.helpers";

const HEROIC_STRIKE: SpellDefinition = { id: 78, name: "Heroic Strike", rank: 1, icon: 132282, isHarmful: true };
const CLAW: SpellDefinition = { id: 1082, name: "Claw", rank: 1, icon: 132140, isHarmful: true };
const LOW_RAGE = { type: "myRage", value: 30 };
const LOW_ENERGY = { type: "myEnergy", value: 40 };
const GREY = "|cff808080";
const NO_POWER = "(your class has none of it)|r";

interface Power {
    rage?: number;
    energy?: number;
    /** In a fight, where the game hands the number as a secret. */
    isFight?: boolean;
    /** The power the bar shows (a druid's form): none, the class's. */
    powerType?: number;
}

/** A player of the class with the spell on button 1, lit by a row of this one condition, at this rage or energy. */
function createPlayer(character: CharacterClass, spell: SpellDefinition, condition: unknown, power: Power): World {
    const procRows = {
        own: [{ id: "own.1", spellId: spell.id, name: "power", ruleSets: [{ conditions: [condition] }] }],
        changed: {},
        deleted: {},
        isConverted: true,
    };
    const world = createWorld(
        (state) => {
            playAs(state, character);
            learnSpell(state, spell);
            state.bars[1] = spell.id;
            state.rage = power.rage ?? 0;
            state.energy = power.energy ?? 100;
            state.isInCombat = power.isFight === true;
            state.isPowerSecret = power.isFight === true;
            state.powerType = power.powerType;
        },
        { shouldUseProcRules: true, procRows },
    );
    world.advance(1);
    return world;
}

describe("a rule set on the player's rage or energy", () => {
    it("lights below the rage it asks for, and from it on with or more, the addon comparing out of a fight", () => {
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, LOW_RAGE, { rage: 29 }).glowAlphasOn(1)).toEqual([1]);
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, LOW_RAGE, { rage: 30 }).glowAlphasOn(1)).toEqual([]);
        const atLeast = { ...LOW_RAGE, isNot: true };
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, atLeast, { rage: 30 }).glowAlphasOn(1)).toEqual([1]);
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, atLeast, { rage: 29 }).glowAlphasOn(1)).toEqual([]);
    });

    it("goes by the game's secret number in a fight, its gate at the same edges", () => {
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, LOW_RAGE, { rage: 29, isFight: true }).glowAlphasOn(1)).toEqual([1]);
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, LOW_RAGE, { rage: 30, isFight: true }).glowAlphasOn(1)).toEqual([0]);
        const atLeast = { ...LOW_RAGE, isNot: true };
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, atLeast, { rage: 30, isFight: true }).glowAlphasOn(1)).toEqual([1]);
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, atLeast, { rage: 29, isFight: true }).glowAlphasOn(1)).toEqual([0]);
    });

    it("lights a druid's spell below the energy it asks for only in the form that has it", () => {
        const cat = { powerType: POWER.Energy, isFight: true };
        expect(createPlayer(DRUID, CLAW, LOW_ENERGY, { ...cat, energy: 30 }).glowAlphasOn(1)).toEqual([1]);
        expect(createPlayer(DRUID, CLAW, LOW_ENERGY, { ...cat, energy: 80 }).glowAlphasOn(1)).toEqual([0]);
        // In caster form the bar shows mana: the rage's 0 means nothing
        expect(createPlayer(DRUID, CLAW, LOW_RAGE, { rage: 0, powerType: POWER.Mana }).glowAlphasOn(1)).toEqual([]);
    });

    it("never lights for a class with none of it", () => {
        expect(createPlayer(WARRIOR, HEROIC_STRIKE, LOW_ENERGY, { energy: 0 }).glowAlphasOn(1)).toEqual([]);
    });
});

describe("the energy and rage in the rule set editor", () => {
    /** The editor's types for a player of the class, on the first rule set of their row. */
    function listTypes(character: CharacterClass): string[] {
        const world = openProcs(
            [{ id: "own.1", spellId: HEROIC_STRIKE.id, name: "mine", ruleSets: [{ conditions: [LOW_RAGE] }] }],
            {},
            (state) => {
                playAs(state, character);
                learnSpell(state, HEROIC_STRIKE);
            },
        );
        const window = openWindow(world, "Heroic Strike (mine)");
        const line = listLines(world, window)[0]!;
        expect(line.words).toBe("My rage below 30");
        line.frame.scripts.OnMouseUp!(line.frame);
        const types = world.openMenu(listEditorLines(world)[0]!.type).map((choice) => choice.label);
        toggleTable();
        return types;
    }

    it("offers each to the classes that have it, and greys it for the others, saying why", () => {
        const warrior = listTypes(WARRIOR);
        expect(warrior).toContain("My rage");
        expect(warrior).toContain(`${GREY}My energy ${NO_POWER}`);
        const druid = listTypes(DRUID);
        expect(druid).toContain("My rage");
        expect(druid).toContain("My energy");
    });
});
