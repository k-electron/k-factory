/**
 * A control's tap target on a touch screen (ticket 612): 44 px, the design language's Target row,
 * measured to a hundredth of a pixel.
 */

/** The least a control the Owner taps measures on a touch screen, in CSS px. */
export const TAP_TARGET = 44;

/**
 * A measured length in CSS px, rounded to a hundredth of a pixel. A box placed by a transform
 * reads 43.99997 px on a phone's 2.625 pixel ratio from float rounding alone; a hundredth is far
 * under a device pixel at any ratio, so a control a hundredth short still reads short. A control
 * with no box (not on screen) reads 0.
 */
export function tapLength(px: number | undefined): number {
  return Math.round((px ?? 0) * 100) / 100;
}
