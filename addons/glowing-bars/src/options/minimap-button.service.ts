// The button at the edge of the minimap: a left-click opens the table of looks, a right-click the settings, a Shift-click
// the Welcome tab, and a Ctrl+Shift-click hides it (its switch on the General tab shows it again). LibDBIcon-1.0 (shipped
// in Libs/) makes it of a LibDataBroker launcher: it draws it, drags it around a minimap of any shape, and reads and writes
// its saved table as it is, so a tool that tidies up the minimap hides it for good. A minimap button bag takes it in, as a
// named child of the minimap.
import { OnEvent, type OnFirstLogin } from "@wowkit/core";
import type { MessagesService, OptionsService } from "@wowkit/ui";
import type { AddonLocale } from "../locale/locale.interface";
import type { AddonSettingsService, MinimapIcon } from "../settings/settings.interface";
import { changeMinimapButtonShown, MINIMAP_ICON_KEY as ICON_KEY } from "../settings/view-settings";
import type { StyleTableService } from "./style-table.service";
import type { WelcomeService } from "./welcome.service";
import { LOGO_TEXTURE } from "./welcome-tab";

/** The name the libraries know the button by. */
const ICON_NAME = "GlowingBars";
/** The gold of a tooltip's title. */
const TITLE_COLOR = { r: 1, g: 0.82, b: 0 };

// The libraries' own methods, under their own names
type ClickHandler = (this: void, frame: unknown, mouseButton: string) => void;
type TooltipFiller = (this: void, tooltip: GameTooltip) => void;
/** Undefined when an object of that name is there already. */
type ObjectMaker = (this: DataBroker, name: string, object: Launcher) => Launcher | undefined;
type IconRegistrar = (this: IconLibrary, name: string, object: Launcher, db: MinimapIcon) => void;
type IconToggler = (this: IconLibrary, name: string) => void;

/** What LibDataBroker-1.1 keeps of the button: what it shows, and what a click and the mouse over it do. */
interface Launcher {
    type: "launcher";
    icon: string;
    label: string;
    OnClick: ClickHandler;
    OnTooltipShow: TooltipFiller;
}

interface DataBroker {
    NewDataObject: ObjectMaker;
}

interface IconLibrary {
    Register: IconRegistrar;
    Show: IconToggler;
    Hide: IconToggler;
}

type LibraryLoader = (this: void, name: string, isSilent: boolean) => unknown;

/** A library the TOC loaded (LibStub keeps the newest copy any addon brought); undefined if none did. */
function readLibrary<T>(name: string): T | undefined {
    const loader = (_G as unknown as { LibStub?: LibraryLoader }).LibStub;
    return loader === undefined ? undefined : (loader(name, true) as T | undefined);
}

export class MinimapButtonService implements OnFirstLogin {
    private icons: IconLibrary | undefined;
    /** The tooltip the library showed the button's lines in. */
    private tooltip: GameTooltip | undefined;

    constructor(
        private readonly table: StyleTableService,
        private readonly options: OptionsService,
        private readonly welcome: WelcomeService,
        private readonly settings: AddonSettingsService,
        private readonly locale: AddonLocale,
        private readonly messages: MessagesService,
    ) {}

    onFirstLogin(): void {
        // A user interface without the minimap (replaced by another addon) has nowhere to put it
        if ((_G as unknown as { Minimap?: Frame }).Minimap === undefined) return;
        const broker = readLibrary<DataBroker>("LibDataBroker-1.1");
        const icons = readLibrary<IconLibrary>("LibDBIcon-1.0");
        const launcher = broker?.NewDataObject(ICON_NAME, {
            type: "launcher",
            icon: LOGO_TEXTURE,
            label: this.locale.getText("TITLE"),
            OnClick: (_frame, mouseButton) => this.openFor(mouseButton),
            OnTooltipShow: (tooltip) => this.fillTooltip(tooltip),
        });
        if (icons === undefined || launcher === undefined) return;
        // The repair always makes the table
        icons.Register(ICON_NAME, launcher, this.settings.get(ICON_KEY)!);
        this.icons = icons;
    }

    /** Only its own switch shows or hides it: a button bag that took it in keeps it as it wants. */
    @OnEvent("setting.changed")
    applySetting(key: string): void {
        if (key !== ICON_KEY) return;
        if (this.settings.get(ICON_KEY)?.hide === true) this.icons?.Hide(ICON_NAME);
        else this.icons?.Show(ICON_NAME);
    }

    private openFor(mouseButton: string): void {
        if (mouseButton === "LeftButton" && IsControlKeyDown() && IsShiftKeyDown()) this.hideButton();
        else if (IsShiftKeyDown()) this.options.open(this.welcome.getTab());
        else if (mouseButton === "RightButton") this.options.open();
        else this.table.toggle();
    }

    /** Its switch goes off, which hides it; the chat says where to switch it on again. */
    private hideButton(): void {
        this.tooltip?.Hide();
        changeMinimapButtonShown(this.settings, false);
        this.messages.say(this.locale.getText("MSG_MINIMAP_HIDDEN"));
    }

    private fillTooltip(tooltip: GameTooltip): void {
        this.tooltip = tooltip;
        tooltip.SetText(this.locale.getText("TITLE"), TITLE_COLOR.r, TITLE_COLOR.g, TITLE_COLOR.b);
        tooltip.AddLine(this.locale.getText("MINIMAP_TIP"), 1, 1, 1);
    }
}
