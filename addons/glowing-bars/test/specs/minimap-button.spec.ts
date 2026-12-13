// The minimap button, made by the LibDBIcon-1.0 the addon ships (the real library, loaded from the TOC as the game does).
import { createWorld, describe, expect, it, playAs, MINIMAP_CENTER, PRIEST, type FakeFrame, type World } from "@wowkit/test-kit";
import { showTab } from "./table.helpers";

const ICON_NAME = "GlowingBars";
const BUTTON_NAME = `LibDBIcon10_${ICON_NAME}`;
const SCAN_LABEL = "Check that Glowing Bars finds your buttons";
/** Half the minimap's width, and the library's gap out of its edge. */
const RADIUS = 75;

/** The library as a tool that tidies up the minimap reads it. */
interface IconLibrary {
    GetMinimapButton(name: string): (FakeFrame & { db?: { hide?: boolean } }) | undefined;
    Hide(name: string): void;
}

function readIconLibrary(): IconLibrary {
    const loader = (_G as unknown as { LibStub: (this: void, name: string) => IconLibrary }).LibStub;
    return loader("LibDBIcon-1.0");
}

function createPlayer(saved: Record<string, unknown> = {}): World {
    const world = createWorld((state) => playAs(state, PRIEST), { isWelcomeDone: true, isCooldownChoiceSeen: true, ...saved });
    world.advance(1);
    return world;
}

function findButton(world: World): FakeFrame {
    return world.frames.find((frame) => frame.name === BUTTON_NAME)!;
}

function findWindow(world: World, name: string): FakeFrame | undefined {
    return world.findFrame((frame) => frame.name === name);
}

/** What the character saved of the button: hidden or not, and where. */
function readSaved(world: World): { hide?: boolean; minimapPos?: number } {
    return world.getSavedSettings()?.minimapIcon as { hide?: boolean; minimapPos?: number };
}

/** How far right of the minimap's middle the button is, to the pixel. */
function readX(world: World): number {
    return Math.round(findButton(world).anchorX!);
}

function click(world: World, mouseButton: string): void {
    const button = findButton(world);
    button.scripts.OnClick!(button, mouseButton);
    world.advance(1);
}

function isWelcomeShown(world: World): boolean {
    const row = world.frames.find((frame) => (frame as unknown as { optionLabel?: string }).optionLabel === SCAN_LABEL);
    return findWindow(world, "GlowingBarsOptions")?.isShown === true && row?.parent?.isShown === true;
}

describe("the minimap button", () => {
    it("is the library's, and a named child of the minimap, so a minimap button bag takes it in", () => {
        const button = findButton(createPlayer());
        expect(readIconLibrary().GetMinimapButton(ICON_NAME) === button).toBe(true);
        expect(button.parent?.name).toBe("Minimap");
        expect(button.isShown).toBe(true);
        expect(button.scripts.OnClick === undefined).toBe(false);
    });

    it("opens the table on a left-click, and closes it on the next", () => {
        const world = createPlayer();
        click(world, "LeftButton");
        expect(findWindow(world, "GlowingBarsLooks")?.isShown).toBe(true);
        click(world, "LeftButton");
        expect(findWindow(world, "GlowingBarsLooks")?.isShown).toBe(false);
    });

    it("opens the settings on a right-click, and the Welcome tab on a Shift-click", () => {
        const world = createPlayer();
        click(world, "RightButton");
        expect(findWindow(world, "GlowingBarsOptions")?.isShown).toBe(true);
        showTab(world, "General");
        expect(isWelcomeShown(world)).toBe(false);
        findWindow(world, "GlowingBarsOptions")!.Hide();
        world.state.isShiftDown = true;
        click(world, "LeftButton");
        expect(isWelcomeShown(world)).toBe(true);
        expect(findWindow(world, "GlowingBarsLooks")?.isShown ?? false).toBe(false);
    });

    it("hides itself on a Ctrl+Shift-click, says where to show it again, and opens nothing", () => {
        const world = createPlayer();
        world.state.isShiftDown = true;
        world.state.isControlDown = true;
        click(world, "LeftButton");
        expect(findButton(world).isShown).toBe(false);
        expect(readSaved(world).hide).toBe(true);
        expect(world.chat.some((line) => line.includes("Turn it back on in /gb settings"))).toBe(true);
        expect(findWindow(world, "GlowingBarsOptions")?.isShown ?? false).toBe(false);
        world.setOption("isMinimapButtonShown", true);
        expect(findButton(world).isShown).toBe(true);
    });

    it("is hidden and shown again by its switch on the General tab", () => {
        const world = createPlayer();
        world.setOption("isMinimapButtonShown", false);
        expect(findButton(world).isShown).toBe(false);
        world.setOption("isMinimapButtonShown", true);
        expect(findButton(world).isShown).toBe(true);
        expect(findButton(createPlayer({ minimapIcon: { hide: true, minimapPos: 225 } })).isShown).toBe(false);
    });

    it("stays hidden after a reload when a tool that tidies up the minimap hid it through the library", () => {
        const world = createPlayer();
        const library = readIconLibrary();
        // What such a tool does: the addon's own saved flag, then the library's Hide
        library.GetMinimapButton(ICON_NAME)!.db!.hide = true;
        library.Hide(ICON_NAME);
        expect(findButton(world).isShown).toBe(false);
        expect(findButton(createPlayer(world.getSavedSettings())).isShown).toBe(false);
    });

    it("starts at the bottom left of the minimap", () => {
        expect(readX(createPlayer())).toBe(Math.round(-RADIUS * Math.sqrt(0.5)));
    });

    it("follows the mouse around the minimap while dragged, and stays where it is let go", () => {
        const world = createPlayer();
        const button = findButton(world);
        button.scripts.OnDragStart!(button);
        world.state.cursorPosition = { x: MINIMAP_CENTER.x - 100, y: MINIMAP_CENTER.y };
        button.scripts.OnUpdate!(button, 0.1);
        expect(readX(world)).toBe(-RADIUS);
        button.scripts.OnDragStop!(button);
        expect(button.scripts.OnUpdate).toBe(undefined);
        expect(readSaved(world).minimapPos).toBe(180);
        expect(readX(createPlayer({ minimapIcon: { hide: false, minimapPos: 0 } }))).toBe(RADIUS);
    });

    it("keeps where an older version had it, and whether it was hidden", () => {
        const world = createPlayer({ isMinimapButtonShown: false, minimapButtonAngle: 0 });
        expect(findButton(world).isShown).toBe(false);
        expect(readSaved(world)).toEqual({ hide: true, minimapPos: 0 });
        const shown = createPlayer({ isMinimapButtonShown: true, minimapButtonAngle: 90 });
        expect(findButton(shown).isShown).toBe(true);
        expect(readSaved(shown)).toEqual({ hide: false, minimapPos: 90 });
    });
});
