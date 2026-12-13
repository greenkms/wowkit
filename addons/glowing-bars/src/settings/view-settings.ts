// The settings of the addon's own windows and buttons: the table of looks, and the button at the minimap.
import type { AddonSettings, AddonSettingsService, MinimapIcon, TableTab } from "./settings.interface";

/** The tabs of the table of looks, which a saved tab has to be one of. */
const TABLE_TAB_KEYS: TableTab[] = ["buffs", "debuffs", "cooldowns", "procs", "consumables", "oldRanks", "sounds", "help"];

/** The keys of these settings. */
type ViewKey = "isTableAdvanced" | "tableTab" | "shownUnlearned";

export const MINIMAP_ICON_KEY = "minimapIcon";

/** Where the minimap button starts: at the bottom left of the minimap. */
const FIRST_ANGLE = 225;

/** The two settings of the minimap button before LibDBIcon-1.0 kept it, in the profile. */
interface OldMinimapSettings {
    isMinimapButtonShown?: unknown;
    minimapButtonAngle?: unknown;
}

/** The table of looks opens in its Basic view, on its first tab, the spells not learned yet left out (a new table each time). */
export function createViewSettings(): Pick<AddonSettings, ViewKey> {
    return { isTableAdvanced: false, tableTab: "buffs", shownUnlearned: {} };
}

/** A tab no longer known is the default again; the minimap button's table is made, or put right. */
export function repairViewSettings(values: AddonSettings, defaults: AddonSettings): void {
    if (!TABLE_TAB_KEYS.includes(values.tableTab)) values.tableTab = defaults.tableTab;
    values.minimapIcon = repairMinimapIcon(values.minimapIcon, values as OldMinimapSettings);
}

/**
 * A character without the table gets it of what the profile kept before (hidden, and where); the old settings stay, for
 * the other characters on the profile. A place that is not a number is the first one again. The same table is kept, as
 * LibDBIcon-1.0 may already hold it.
 */
function repairMinimapIcon(saved: unknown, old: OldMinimapSettings): MinimapIcon {
    if (type(saved) !== "table") {
        const angle = old.minimapButtonAngle;
        return { hide: old.isMinimapButtonShown === false, minimapPos: type(angle) === "number" ? (angle as number) : FIRST_ANGLE };
    }
    const icon = saved as MinimapIcon;
    icon.hide = icon.hide === true;
    if (type(icon.minimapPos) !== "number") icon.minimapPos = FIRST_ANGLE;
    return icon;
}

/** Shows or hides the minimap button for good: its switch on the General tab, and its own Ctrl+Shift-click. */
export function changeMinimapButtonShown(settings: AddonSettingsService, isShown: boolean): void {
    // The same table: LibDBIcon-1.0 holds it, and the repair always makes it
    const icon = settings.get(MINIMAP_ICON_KEY)!;
    icon.hide = !isShown;
    settings.change(MINIMAP_ICON_KEY, icon);
}
