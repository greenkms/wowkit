// The fake frame's shape: what the tests read of a frame the addon made, and the methods the fake game models.

/** A frame's script handler. */
export type Script = (...args: any[]) => void;

export interface FakeFrame {
    frameType: string;
    name: string | undefined;
    parent: FakeFrame | undefined;
    template: string | undefined;
    /** The action slot of an action button. */
    action: number | undefined;
    isShown: boolean;
    /** The opacity the addon set (a glow faded by a hidden value). */
    alpha: number;
    /** Drawn in full whatever its parent's opacity (SetIgnoreParentAlpha). */
    isIgnoringParentAlpha: boolean;
    text: string | undefined;
    /** A secure button's attributes (SetAttribute): what a click of it does. */
    attributes?: { [name: string]: unknown };
    /** The frame the addon last anchored this one to (SetPoint), and how far right of that point. */
    anchor?: FakeFrame;
    /** The point of this frame that was anchored ("LEFT"). */
    anchorPoint?: string;
    anchorX?: number;
    /** The width the addon set (36, the size of an action button, until it sets one). */
    width: number;
    /** The height the addon set (36 until it sets one). */
    height: number;
    /** A scroll frame's content (SetScrollChild). */
    scrollChild?: FakeFrame;
    scale: number;
    /** When it was last brought in front (Raise): the larger, the nearer the front; undefined, never. */
    raisedAt?: number;
    /** A check button's state. */
    isChecked: boolean;
    /** A button's state (SetEnabled, Enable, Disable). */
    isEnabled: boolean;
    scripts: { [script: string]: Script | undefined };
    events: { [event: string]: true | undefined };
    fontStrings: FakeFrame[];
    /** The textures it made, each with the file it was given (SetTexture). */
    textures: FakeFrame[];
    file?: string;
    /** A texture's look: gray or not, and the color it is tinted with. */
    isDesaturated?: boolean;
    vertexColor?: number[];
    /** The masks on a texture (AddMaskTexture). */
    masks?: FakeFrame[];
    /** A status bar's range and value (a plain number, or a secret one: see createSecretNumber), and its fill. */
    barMin?: number;
    barMax?: number;
    barValue?: unknown;
    fill?: FakeFrame;
    // The parts of the spell-alert glow template
    ProcStartAnim?: FakeFrame;
    ProcLoop?: FakeFrame;
    ProcAltGlow?: FakeFrame;
    ProcStartFlipbook?: FakeFrame;
    ProcLoopFlipbook?: FakeFrame;
    Show(): void;
    Hide(): void;
    IsShown(): boolean;
    SetShown(isShown: boolean): void;
    SetAlpha(alpha: number): void;
    GetAlpha(): number;
    /** Its opacity times its parents', unless it ignores theirs. */
    GetEffectiveAlpha(): number;
    SetIgnoreParentAlpha(ignore: boolean): void;
    SetScript(script: string, handler: Script | undefined): void;
    GetName(): string | undefined;
    GetFrameLevel(): number;
    SetWidth(width: number): void;
    SetScale(scale: number): void;
    SetAttribute(name: string, value: unknown): void;
    RegisterForClicks(...clicks: string[]): void;
    SetPoint(point: string, relativeTo?: unknown, relativePoint?: unknown, x?: unknown, y?: unknown): void;
    SetParent(parent: unknown): void;
    GetParent(): FakeFrame | undefined;
    /** An animation group whose animations do nothing (a fade-out of a minimap button). */
    CreateAnimationGroup(): unknown;
    IsVisible(): boolean;
    HookScript(script: string, handler: Script): void;
    GetEffectiveScale(): number;
    SetSize(width: number, height?: number): void;
    SetHeight(height: number): void;
    SetScrollChild(child: FakeFrame): void;
    GetWidth(): number;
    GetHeight(): number;
    RegisterEvent(event: string): boolean;
    RegisterUnitEvent(event: string): boolean;
    UnregisterEvent(event: string): void;
    UnregisterAllEvents(): void;
    SetText(text: string): void;
    GetText(): string | undefined;
    SetChecked(isChecked?: boolean): void;
    SetEnabled(isEnabled?: boolean): void;
    Enable(): void;
    Disable(): void;
    IsEnabled(): boolean;
    GetChecked(): boolean;
    CreateFontString(): FakeFrame;
    CreateTexture(): FakeFrame;
}
