// The game's frames (windows, buttons, text). The addon creates them, shows and hides them and sets
// scripts on them. Only what the addon does is modelled; any other method of a frame does nothing.
import { defineValues } from "./define";
import { addFlipbookCoords } from "./flipbooks";
import { addFocus, addRaise } from "./focus";
import { addRegions, addStatusBar, addTextureParts } from "./frame-parts";
import type { FakeFrame } from "./fake-frame";

export type { FakeFrame } from "./fake-frame";

const doNothing = () => undefined;

// Any method nobody modelled (SetPoint, SetSize...) is found as a function that does nothing
const unmodelledMethods: object = {
    __index: (_table: unknown, key: unknown) =>
        type(key) === "string" && string.match(key as string, "^%u")[0] !== undefined ? doNothing : undefined,
};

/** An object that answers every method with a no-op: the game's settings categories, layouts, ... */
export function createInertObject<T>(): T {
    return setmetatable({}, unmodelledMethods) as T;
}

interface FrameInit {
    frameType: string;
    name?: string;
    parent?: FakeFrame;
    template?: string;
}

function createFakeFrame(init: FrameInit): FakeFrame {
    const frame: FakeFrame = {
        frameType: init.frameType,
        name: init.name,
        parent: init.parent,
        template: init.template,
        action: undefined,
        isShown: true,
        alpha: 1,
        isIgnoringParentAlpha: false,
        text: undefined,
        width: 36,
        height: 36,
        scale: 1,
        isChecked: false,
        isEnabled: true,
        scripts: {},
        events: {},
        fontStrings: [],
        textures: [],
        Show() {
            if (this.isShown) return;
            this.isShown = true;
            this.scripts.OnShow?.(this);
        },
        Hide() {
            if (!this.isShown) return;
            this.isShown = false;
            this.scripts.OnHide?.(this);
        },
        SetShown(isShown) {
            if (isShown) this.Show();
            else this.Hide();
        },
        SetAlpha(alpha) {
            this.alpha = alpha;
        },
        GetAlpha() {
            return this.alpha;
        },
        GetEffectiveAlpha() {
            const parentAlpha = this.parent !== undefined && this.isIgnoringParentAlpha !== true ? this.parent.GetEffectiveAlpha() : 1;
            return this.alpha * parentAlpha;
        },
        SetIgnoreParentAlpha(ignore) {
            this.isIgnoringParentAlpha = ignore;
        },
        IsShown() {
            return this.isShown;
        },
        SetScript(script, handler) {
            this.scripts[script] = handler;
        },
        GetName() {
            return this.name;
        },
        GetFrameLevel() {
            return 1;
        },
        SetAttribute(name, value) {
            this.attributes ??= {};
            this.attributes[name] = value;
        },
        RegisterForClicks() {
            // Which clicks a button takes: every one, in the fake
        },
        SetScale(scale) {
            this.scale = scale;
        },
        SetWidth(width) {
            this.width = width;
        },
        SetPoint(point, relativeTo, _relativePoint, x) {
            if (type(relativeTo) === "table") this.anchor = relativeTo as FakeFrame;
            this.anchorPoint = point;
            this.anchorX = type(x) === "number" ? (x as number) : undefined;
        },
        SetParent(parent) {
            this.parent = type(parent) === "table" ? (parent as FakeFrame) : undefined;
        },
        GetParent() {
            return this.parent;
        },
        CreateAnimationGroup() {
            const group = createInertObject<{ CreateAnimation: () => unknown }>();
            group.CreateAnimation = () => createInertObject();
            return group;
        },
        // Shown, and every parent shown too
        IsVisible() {
            return this.isShown && (this.parent === undefined || this.parent.IsVisible());
        },
        // The handler runs after the script the frame has
        HookScript(script, handler) {
            const before = this.scripts[script];
            this.scripts[script] = (...args) => {
                before?.(...args);
                handler(...args);
            };
        },
        GetEffectiveScale() {
            return 1;
        },
        SetSize(width, height) {
            this.width = width;
            if (height !== undefined) this.height = height;
        },
        SetHeight(height) {
            this.height = height;
        },
        SetScrollChild(child) {
            this.scrollChild = child;
        },
        GetWidth() {
            return this.width;
        },
        GetHeight() {
            return this.height;
        },
        RegisterEvent(event) {
            this.events[event] = true;
            return true;
        },
        RegisterUnitEvent(event) {
            this.events[event] = true;
            return true;
        },
        UnregisterEvent(event) {
            this.events[event] = undefined;
        },
        UnregisterAllEvents() {
            this.events = {};
        },
        SetText(text) {
            this.text = text;
        },
        GetText() {
            return this.text;
        },
        SetChecked(isChecked) {
            this.isChecked = isChecked === true;
        },
        SetEnabled(isEnabled) {
            this.isEnabled = isEnabled === true;
        },
        Enable() {
            this.isEnabled = true;
        },
        Disable() {
            this.isEnabled = false;
        },
        IsEnabled() {
            return this.isEnabled;
        },
        GetChecked() {
            return this.isChecked;
        },
        CreateFontString() {
            const fontString = createFakeFrame({ frameType: "FontString", parent: this });
            this.fontStrings.push(fontString);
            return fontString;
        },
        CreateTexture() {
            const texture = createFakeTexture(this);
            this.textures.push(texture);
            return texture;
        },
    };
    addRegions(frame, createFakeTexture);
    if (init.frameType === "StatusBar") addStatusBar(frame, createFakeTexture);
    return setmetatable(frame, unmodelledMethods);
}

/** A texture of the frame: the file it was given, its look, and its masks. */
function createFakeTexture(parent: FakeFrame, frameType = "Texture"): FakeFrame {
    return addTextureParts(createFakeFrame({ frameType, parent }));
}

export interface FrameRegistry {
    all: FakeFrame[];
    create(frameType: string, name?: string, parent?: FakeFrame, template?: string): FakeFrame;
    /** The edit box the player types in (SetFocus), until it is left (ClearFocus). */
    focused: FakeFrame | undefined;
    /** How many times a frame was brought in front (Raise). */
    raiseCount: number;
    /** Delivers a game event to every frame that registered for it. */
    fire(event: string, ...args: unknown[]): void;
}

export function createFrameRegistry(): FrameRegistry {
    const all: FakeFrame[] = [];
    const registry: FrameRegistry = {
        all,
        focused: undefined,
        raiseCount: 0,
        create(frameType, name, parent, template) {
            const frame = createFakeFrame({ frameType, name, parent, template });
            if (template === "ActionButtonSpellAlertTemplate") {
                frame.ProcStartAnim = createFakeFrame({ frameType: "AnimationGroup" });
                frame.ProcLoop = createFakeFrame({ frameType: "AnimationGroup" });
                frame.ProcAltGlow = createFakeTexture(frame);
                frame.ProcStartFlipbook = createFakeTexture(frame);
                frame.ProcLoopFlipbook = createFakeTexture(frame);
                addFlipbookCoords(frame);
            }
            // Its children, as the game lists them (a frame is a child of the frame it was made in)
            (frame as FakeFrame & { GetChildren(): LuaMultiReturn<FakeFrame[]> }).GetChildren = () =>
                $multi(...all.filter((other) => other.parent === frame));
            if (frameType === "EditBox") addFocus(registry, frame);
            addRaise(registry, frame);
            all.push(frame);
            if (name !== undefined) defineValues({ [name]: frame });
            return frame;
        },
        fire(event, ...args) {
            for (const frame of [...all]) {
                if (frame.events[event] !== undefined) frame.scripts.OnEvent?.(frame, event, ...args);
            }
        },
    };
    return registry;
}
