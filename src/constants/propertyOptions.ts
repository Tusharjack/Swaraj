import type {
  AreaUnit,
  BuildingType,
  ConstructionStatus,
  FacingDirection,
  FloorBand,
  FurnishingStatus,
  ParkingType,
  PossessionTimeline,
} from '../types/database';

// Shared option lists used by BOTH the search filter sheet and the
// list/edit property form, so the values stored always match the values
// being filtered on.

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

// ── 1. Flat Configuration (BHK) — multi-select ───────────────────────────────
// Values are string keys because 2.5 / 3.5 BHK are not integers in the DB,
// and a Studio / 1 RK maps to bedrooms = 0.
export type BhkKey = '1rk' | '1' | '2' | '2.5' | '3' | '3.5' | '4' | '4plus';

export const BHK_OPTIONS: Option<BhkKey>[] = [
  { value: '1rk', label: '1 RK / Studio' },
  { value: '1', label: '1 BHK' },
  { value: '2', label: '2 BHK' },
  { value: '2.5', label: '2.5 BHK' },
  { value: '3', label: '3 BHK' },
  { value: '3.5', label: '3.5 BHK' },
  { value: '4', label: '4 BHK' },
  { value: '4plus', label: '4+ BHK / Penthouse / Duplex' },
];

/** Map a BHK chip to the integer bedroom count stored in properties.bedrooms. */
export function bhkKeyToBedrooms(key: BhkKey): number {
  switch (key) {
    case '1rk': return 0;   // Studio / 1 RK
    case '1': return 1;
    case '2':
    case '2.5': return 2;
    case '3':
    case '3.5': return 3;
    case '4': return 4;
    case '4plus': return 4; // treated as "4 or more"
    default: return 1;
  }
}

/** Count of properties matching any of the selected BHK chips. */
export function matchBhk(bedrooms: number, selected: BhkKey[]): boolean {
  if (selected.length === 0) return true;
  const value = Number(bedrooms ?? 0);
  return selected.some((key) => {
    const keyBedrooms = bhkKeyToBedrooms(key);
    if (key === '4plus') return value >= 4;
    if (key === '1rk') return value <= 0;
    return value === keyBedrooms;
  });
}

// ── 2. Budget Range — tappable chips (single select) ────────────────────────
const LAKH = 100000;
const CRORE = 10000000;

export interface BudgetBand {
  key: string;
  label: string;
  min: number;
  max: number;
}

export const BUDGET_OPTIONS: BudgetBand[] = [
  { key: 'u25', label: 'Up to ₹25 Lakh', min: 0, max: 25 * LAKH },
  { key: '25-50', label: '₹25 – ₹50 Lakh', min: 25 * LAKH, max: 50 * LAKH },
  { key: '50-75', label: '₹50 – ₹75 Lakh', min: 50 * LAKH, max: 75 * LAKH },
  { key: '75-100', label: '₹75 Lakh – ₹1 Crore', min: 75 * LAKH, max: 1 * CRORE },
  { key: '100-150', label: '₹1 – ₹1.5 Crore', min: 1 * CRORE, max: 1.5 * CRORE },
  { key: '150-200', label: '₹1.5 – ₹2 Crore', min: 1.5 * CRORE, max: 2 * CRORE },
  { key: '200plus', label: '₹2 Crore+', min: 2 * CRORE, max: 100 * CRORE },
];

// ── 3. Property / Transaction Status — multi-select ─────────────────────────
export const CONSTRUCTION_OPTIONS: Option<ConstructionStatus>[] = [
  { value: 'new_booking', label: 'New Booking / Under Construction' },
  { value: 'ready_to_move', label: 'Ready to Move' },
  { value: 'resale', label: 'Resale' },
];

// ── 4. Furnishing Status — multi-select ─────────────────────────────────────
export const FURNISHING_OPTIONS: Option<FurnishingStatus>[] = [
  { value: 'unfurnished', label: 'Unfurnished' },
  { value: 'semi_furnished', label: 'Semi-Furnished (trolleys, wardrobes, fittings)' },
  { value: 'fully_furnished', label: 'Fully Furnished' },
];

// ── 5. Parking Preference — multi-select ────────────────────────────────────
export const PARKING_OPTIONS: Option<ParkingType>[] = [
  { value: 'covered', label: 'Covered Car Parking' },
  { value: 'open', label: 'Open Car Parking' },
  { value: 'two_wheeler', label: 'Two-Wheeler Parking Only' },
];

// ── 6. Society / Building Type — multi-select ───────────────────────────────
export const BUILDING_TYPE_OPTIONS: Option<BuildingType>[] = [
  { value: 'gated', label: 'Gated Community / Large Township' },
  { value: 'standalone', label: 'Standalone Building' },
  { value: 'lift_only', label: 'Building with Lift Only' },
];

// ── 7. Society Amenities — multi-select scrollable grid ─────────────────────
// Stored verbatim in properties.amenities[], so filters match exactly.
export const AMENITY_OPTIONS: string[] = [
  'Lift',
  'Power Backup',
  '24x7 Security / CCTV',
  'Swimming Pool',
  'Gymnasium / Health Club',
  'Club House',
  "Children's Play Area",
  'Garden / Jogging Track',
  'Solar Water Heater',
  'Rainwater Harvesting',
  'Visitor Parking',
  'Piped Gas Connection',
];

// ── 8. Floor Preference — optional multi-select ─────────────────────────────
export interface FloorOption extends Option<FloorBand | 'exclude_top'> {}

export const FLOOR_OPTIONS: FloorOption[] = [
  { value: 'ground_lower', label: 'Ground / Lower (1st–4th)' },
  { value: 'middle', label: 'Middle (5th–10th)' },
  { value: 'higher', label: 'Higher (11th+)' },
  { value: 'exclude_top', label: 'Exclude Top Floor' },
];

// ── 9. Facing / Vastu — optional multi-select ───────────────────────────────
export const FACING_OPTIONS: Option<FacingDirection>[] = [
  { value: 'east', label: 'East Facing' },
  { value: 'west', label: 'West Facing' },
  { value: 'north', label: 'North Facing' },
  { value: 'south', label: 'South Facing' },
];

// ── 10. Possession / Purchase Timeline — single select ──────────────────────
export const POSSESSION_OPTIONS: Option<PossessionTimeline>[] = [
  { value: 'immediate', label: 'Immediate (Within 15 Days)' },
  { value: '1_month', label: 'Within 1 Month' },
  { value: '3_months', label: 'Within 3 Months' },
  { value: '6_months', label: '6 Months or Later' },
];

// ── Plot / land area units ──────────────────────────────────────────────────
export const AREA_UNIT_OPTIONS: Option<AreaUnit>[] = [
  { value: 'sqft', label: 'Sq. Ft.' },
  { value: 'sqm', label: 'Sq. Meter' },
  { value: 'acre', label: 'Acre' },
];

export const AREA_UNIT_SHORT: Record<AreaUnit, string> = {
  sqft: 'sq.ft',
  sqm: 'sq.m',
  acre: 'acre',
};

/** Format a stored area value for display with its unit suffix. */
export function formatArea(value: number, unit?: AreaUnit): string {
  const suffix = AREA_UNIT_SHORT[unit || 'sqft'] || 'sq.ft';
  const rounded = unit === 'acre' ? value : Math.round(value);
  return `${rounded.toLocaleString('en-IN')} ${suffix}`;
}
