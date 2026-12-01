export interface ScreenPin {
  id: string;
  screenX: number;
  screenY: number;
  isSelected: boolean;
  isHovered: boolean;
  /** Pushed back by a selection elsewhere. Loses every collision it is in. */
  isMuted?: boolean;
  /** In the comparison tray. Never hidden — the buyer is looking for exactly this seat. */
  isCompared?: boolean;
  dealScore: number;
  price: number;
}

/** Default minimum screen-pixel distance between pin centers before they collide. */
export const DEFAULT_MIN_PIXEL_DISTANCE = 60;

/** Tighter threshold for mobile where pins render smaller. */
export const MOBILE_MIN_PIXEL_DISTANCE = 47;

/**
 * Given pins with screen-pixel positions, returns the IDs of pins that should
 * be hidden because they overlap a higher-priority pin.
 *
 * Priority (descending): selected > hovered > compared > not muted > dealScore >
 * lower price. Selected, hovered and compared pins are never hidden.
 *
 * Muting outranks price because a muted pin is, by definition, outside what the
 * buyer is looking at — a cheap one should not shoulder out the pin for the
 * region they actually selected.
 */
export function computeCollisionHiddenPins(
  pins: ScreenPin[],
  minPixelDistance: number,
): Set<string> {
  if (pins.length <= 1) return new Set();

  const sorted = [...pins].sort((a, b) => {
    // Selected pins first
    if (a.isSelected !== b.isSelected) return a.isSelected ? -1 : 1;
    // Hovered pins next
    if (a.isHovered !== b.isHovered) return a.isHovered ? -1 : 1;
    // Then anything the buyer is actively comparing
    if (!!a.isCompared !== !!b.isCompared) return a.isCompared ? -1 : 1;
    // Then anything not pushed back by a selection elsewhere
    if (!!a.isMuted !== !!b.isMuted) return a.isMuted ? 1 : -1;
    // Higher deal score wins
    const scoreDiff = b.dealScore - a.dealScore;
    if (scoreDiff !== 0) return scoreDiff;
    // Lower price wins
    return a.price - b.price;
  });

  const minDistSq = minPixelDistance * minPixelDistance;
  const placed: ScreenPin[] = [];
  const hiddenIds = new Set<string>();

  for (const pin of sorted) {
    if (pin.isSelected || pin.isHovered || pin.isCompared) {
      placed.push(pin);
      continue;
    }

    let collides = false;
    for (const p of placed) {
      const dx = p.screenX - pin.screenX;
      const dy = p.screenY - pin.screenY;
      if (dx * dx + dy * dy < minDistSq) {
        collides = true;
        break;
      }
    }

    if (collides) {
      hiddenIds.add(pin.id);
    } else {
      placed.push(pin);
    }
  }

  return hiddenIds;
}
