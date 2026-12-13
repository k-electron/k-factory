import { createContext, type RefObject } from "react";

/**
 * Where a Base UI layer opened from a sheet draws itself, a Combobox's popup: inside the sheet,
 * outside its scrolling body, so it is the sheet's own for its focus and its presses in either
 * form, a phone's Drawer or a wider screen's Sheet (ticket 357). Null outside a sheet, where it
 * draws at the page's end.
 */
export const SheetLayers = createContext<RefObject<HTMLDivElement | null> | null>(null);
