import React, { useMemo, useState } from 'react';
import {
  Search, MapPin, RotateCcw, BellPlus, Check, SlidersHorizontal, X, ChevronDown,
  Home, Building2, IndianRupee, Sofa, Car, Building, Sparkles, Layers, Compass, CalendarClock, Ruler,
} from 'lucide-react';
import type { PropertyType, ListingType, Profile } from '../types/database';
import { api } from '../services/api';
import {
  BHK_OPTIONS,
  BUDGET_OPTIONS,
  CONSTRUCTION_OPTIONS,
  FURNISHING_OPTIONS,
  PARKING_OPTIONS,
  BUILDING_TYPE_OPTIONS,
  AMENITY_OPTIONS,
  FLOOR_OPTIONS,
  FACING_OPTIONS,
  POSSESSION_OPTIONS,
  bhkKeyToBedrooms,
  type BhkKey,
} from '../constants/propertyOptions';

/**
 * All search filters are tap/tick only — no mandatory typing.
 * Order below the search bar: Location/City → Property Type → BHK → Budget →
 * Furnishing → More Filters (everything else in the scrollable sheet).
 */
export interface FilterState {
  searchQuery: string;
  city: string;
  propertyType: PropertyType | 'all';
  listingType: ListingType | 'all';
  bhk: BhkKey[];
  budget: string; // 'any' | BudgetBand.key
  minPrice: number | null; // custom ₹ range — null = no lower bound
  maxPrice: number | null; // custom ₹ range — null = no upper bound
  minArea: number | null;  // custom sq.ft range — null = no lower bound
  maxArea: number | null;  // custom sq.ft range — null = no upper bound
  constructionStatus: string[];
  furnishing: string[];
  parking: string[];
  buildingType: string[];
  amenities: string[];
  floor: string[];
  facing: string[];
  possession: string; // 'any' | PossessionTimeline
}

export const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  city: 'all',
  propertyType: 'all',
  listingType: 'all',
  bhk: [],
  budget: 'any',
  minPrice: null,
  maxPrice: null,
  minArea: null,
  maxArea: null,
  constructionStatus: [],
  furnishing: [],
  parking: [],
  buildingType: [],
  amenities: [],
  floor: [],
  facing: [],
  possession: 'any',
};

interface PropertySearchFilterProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  totalResults: number;
  currentUser?: Profile | null;
  onOpenAuth?: () => void;
}

// ── Tap chip with an inline checkmark when selected ──────────────────────────
const Chip: React.FC<{
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}> = ({ active, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`inline-flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap transition cursor-pointer active:scale-95 ${
      active
        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-200'
        : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
    }`}
  >
    <span
      className={`flex items-center justify-center w-4 h-4 rounded-full border transition ${
        active ? 'bg-white/25 border-white/40' : 'border-slate-300'
      }`}
    >
      {active && <Check className="w-3 h-3" strokeWidth={3} />}
    </span>
    {children}
  </button>
);

// ── Plain pill used across the main search panel (no checkmark) ──────────────
const Pill: React.FC<{
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}> = ({ active, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap transition cursor-pointer active:scale-95 ${
      active
        ? 'bg-indigo-50 border-indigo-400 text-indigo-700 ring-1 ring-indigo-200'
        : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
    }`}
  >
    {children}
  </button>
);

// ── Checkbox tile used for the amenities grid ────────────────────────────────
const CheckTile: React.FC<{
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}> = ({ active, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition cursor-pointer active:scale-[0.97] ${
      active
        ? 'bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm'
        : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-200'
    }`}
  >
    <span
      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
        active ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300'
      }`}
    >
      {active && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
    </span>
    <span className="truncate">{children}</span>
  </button>
);

// ── Section card with icon, hint and a live selected-count badge ─────────────
const SectionCard: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
  count: number;
  children: React.ReactNode;
}> = ({ icon: Icon, title, hint, count, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="p-1.5 bg-white text-indigo-600 rounded-lg border border-indigo-100 shrink-0">
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-900 leading-tight">{title}</h4>
          {hint && <p className="text-[10px] text-slate-400 font-medium truncate">{hint}</p>}
        </div>
      </div>
      {count > 0 && (
        <span className="shrink-0 px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-black rounded-full">
          {count}
        </span>
      )}
    </div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

// ── Range bounds & formatters for the custom min–max sliders ─────────────────
const LAKH = 100000;
const CRORE = 10000000;
const PRICE_MIN = 0;
const PRICE_MAX = 10 * CRORE;
const PRICE_STEP = 250000; // ₹2.5 L
const AREA_MIN = 0;
const AREA_MAX = 50000;    // sq.ft
const AREA_STEP = 500;

const formatPrice = (v: number): string => {
  if (v <= 0) return '₹0';
  if (v >= CRORE) {
    const cr = Math.round((v / CRORE) * 100) / 100;
    return `₹${cr % 1 === 0 ? cr : cr.toFixed(2).replace(/\.?0+$/, '')} Cr`;
  }
  return `₹${Math.round(v / LAKH)} L`;
};

const formatAreaValue = (v: number): string => (v <= 0 ? '0' : v.toLocaleString('en-IN'));

// Compact labels for the budget quick picks — the full band labels are too
// long to sit under the slider.
const BUDGET_SHORT: Record<string, string> = {
  u25: 'Up to ₹25 L',
  '25-50': '₹25–50 L',
  '50-75': '₹50–75 L',
  '75-100': '₹75 L–1 Cr',
  '100-150': '₹1–1.5 Cr',
  '150-200': '₹1.5–2 Cr',
  '200plus': '₹2 Cr+',
};

// Short labels used by the "Applied" summary row
const BHK_SHORT: Record<string, string> = {
  '1rk': '1 RK / Studio',
  '1': '1 BHK',
  '2': '2 BHK',
  '2.5': '2.5 BHK',
  '3': '3 BHK',
  '3.5': '3.5 BHK',
  '4': '4 BHK',
  '4plus': '4+ BHK',
};

const FURNISHING_SHORT: Record<string, string> = {
  unfurnished: 'Unfurnished',
  semi_furnished: 'Semi-Furnished',
  fully_furnished: 'Fully Furnished',
};

const PROPERTY_TYPE_LABEL: Record<string, string> = {
  flat: 'Flat',
  apartment: 'Apartment',
  villa: 'Luxury Villa',
  penthouse: 'Penthouse',
  plot: 'Plot / Land',
  commercial: 'Commercial Space',
  land: 'Land',
  farmhouse: 'Farmhouse',
};

const CITY_LABEL: Record<string, string> = {
  Mumbai: 'Mumbai',
  Pune: 'Pune',
  Goa: 'Goa',
  Bengaluru: 'Bengaluru',
  Delhi: 'Delhi NCR',
};

const CONSTRUCTION_LABEL: Record<string, string> = {
  new_booking: 'Under Construction',
  ready_to_move: 'Ready to Move',
  resale: 'Resale',
};

// Quick category tabs at the top of the search panel. "Buy"/"Rent" drive the
// listing type; "Plot / Land"/"Commercial" drive the property type — all four
// share the same filter state as the Property Type pills, so nothing is
// filtered twice.
const CATEGORY_TABS: { key: string; label: string; kind: 'listing' | 'type'; value: string }[] = [
  { key: 'buy', label: 'Buy', kind: 'listing', value: 'sell' },
  { key: 'rent', label: 'Rent', kind: 'listing', value: 'rent' },
  { key: 'plot', label: 'Plot / Land', kind: 'type', value: 'plot' },
  { key: 'commercial', label: 'Commercial', kind: 'type', value: 'commercial' },
];

// Values must match the DB property_type union — "Flat / Apartment" covers
// both 'flat' and 'apartment' (see propertyService.ts).
const PROPERTY_TYPE_CHIPS: { value: PropertyType | 'all'; label: string }[] = [
  { value: 'all', label: 'All Types' },
  { value: 'apartment', label: 'Flat / Apartment' },
  { value: 'villa', label: 'House / Villa' },
  { value: 'plot', label: 'Plot / Land' },
  { value: 'penthouse', label: 'Penthouse' },
  { value: 'commercial', label: 'Commercial' },
];

const CITY_OPTIONS: { value: string; label: string }[] = [
  { value: 'Mumbai', label: 'Mumbai' },
  { value: 'Pune', label: 'Pune' },
  { value: 'Goa', label: 'Goa' },
  { value: 'Bengaluru', label: 'Bengaluru' },
  { value: 'Delhi', label: 'Delhi NCR' },
];

// Plain <select> option lists for the two dropdowns on the main panel
const FURNISHING_SELECT_OPTIONS = FURNISHING_OPTIONS.map((o) => ({ value: o.value as string, label: o.label }));
const CONSTRUCTION_SELECT_OPTIONS = CONSTRUCTION_OPTIONS.map((o) => ({ value: o.value as string, label: o.label }));

// ── Floating-label dropdown used for Furnishing / Construction status ────────
const SelectField: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  placeholder: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}> = ({ icon: Icon, label, placeholder, value, options, onChange }) => (
  <div className="relative border border-slate-200 rounded-xl bg-slate-50 px-3.5 pt-5 pb-2.5 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:bg-white transition">
    <span className="absolute top-1.5 left-3.5 flex items-center gap-1 text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
      <Icon className="w-3 h-3" /> {label}
    </span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none appearance-none cursor-pointer pr-6"
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 bottom-3.5 pointer-events-none" />
  </div>
);

// ── Dual-thumb range slider (two overlapping range inputs) ───────────────────
const RangeSlider: React.FC<{
  min: number;
  max: number;
  step: number;
  lo: number;
  hi: number;
  format: (v: number) => string;
  onChange: (lo: number, hi: number) => void;
}> = ({ min, max, step, lo, hi, format, onChange }) => {
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
          {lo <= min ? 'Any' : format(lo)}
        </span>
        <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
          {hi >= max ? `${format(max)}+` : format(hi)}
        </span>
      </div>
      <div className="range-slider">
        <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-1.5 rounded-full bg-slate-200" />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-indigo-500"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={lo}
          aria-label="Minimum"
          onChange={(e) => onChange(Math.min(Number(e.target.value), hi), hi)}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={hi}
          aria-label="Maximum"
          onChange={(e) => onChange(lo, Math.max(Number(e.target.value), lo))}
        />
      </div>
    </div>
  );
};

export const PropertySearchFilter: React.FC<PropertySearchFilterProps> = ({
  filters, onFilterChange, totalResults, currentUser, onOpenAuth,
}) => {
  const [savedSearch, setSavedSearch] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const set = <K extends keyof FilterState>(key: K, value: FilterState[K]) =>
    onFilterChange({ ...filters, [key]: value });

  const toggleIn = (key: keyof FilterState, value: string) => {
    const current = filters[key] as string[];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    set(key as any, next as any);
  };

  // Real-estate logic: a plot of land has no BHK, no furnishing and no
  // building amenities (swimming pool, gym, lift…), so those filters are
  // hidden for Plot/Land and Commercial listings.
  const isPlot = filters.propertyType === 'plot';
  const isCommercial = filters.propertyType === 'commercial';
  const showBhk = !isPlot && !isCommercial;
  const showFurnishing = !isPlot;

  // Slider positions — fall back to the outer bounds when the range is unset
  const budgetLo = filters.minPrice ?? PRICE_MIN;
  const budgetHi = filters.maxPrice ?? PRICE_MAX;
  const areaLo = filters.minArea ?? AREA_MIN;
  const areaHi = filters.maxArea ?? AREA_MAX;

  // Changing the property type clears filters that no longer apply, so a
  // hidden selection can never silently narrow the results.
  const handlePropertyTypeChange = (value: PropertyType | 'all') => {
    const next: FilterState = { ...filters, propertyType: value };
    if (value === 'plot') {
      next.bhk = [];
      next.furnishing = [];
      next.parking = [];
      next.buildingType = [];
      next.amenities = [];
      next.floor = [];
    } else if (value === 'commercial') {
      next.bhk = [];
    }
    onFilterChange(next);
  };

  // Quick pick → snaps the slider to that band. Tapping it again clears it,
  // so the chips and the slider always share ONE budget value.
  const applyBudgetBand = (key: string, bandMin: number, bandMax: number) => {
    const isActive = filters.budget === key;
    onFilterChange({
      ...filters,
      budget: isActive ? 'any' : key,
      minPrice: isActive || bandMin <= PRICE_MIN ? null : bandMin,
      maxPrice: isActive || bandMax >= PRICE_MAX ? null : bandMax,
    });
  };

  // Advanced filters only (everything inside the More Filters sheet)
  const advancedCount = useMemo(() =>
    filters.parking.length +
    filters.buildingType.length +
    filters.amenities.length +
    filters.floor.length +
    filters.facing.length +
    (filters.possession !== 'any' ? 1 : 0) +
    (filters.city !== 'all' ? 1 : 0),
  [filters]);

  const scrollToResults = () =>
    document.getElementById('property-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const handleSaveSearch = async () => {
    if (!currentUser) { onOpenAuth?.(); return; }
    try {
      const band = BUDGET_OPTIONS.find((b) => b.key === filters.budget);
      const bandActive = !!band && filters.budget !== 'any';
      await api.saveSavedPreferences(currentUser.id, {
        city: filters.city !== 'all' ? filters.city : null,
        property_type: filters.propertyType !== 'all' ? filters.propertyType : null,
        listing_type: filters.listingType !== 'all' ? filters.listingType : null,
        bedrooms: filters.bhk.length > 0 ? bhkKeyToBedrooms(filters.bhk[0]) : null,
        // Prefer the exact slider range, fall back to the quick-pick band
        min_price: filters.minPrice ?? (bandActive ? band!.min : null),
        max_price: filters.maxPrice ?? (bandActive ? band!.max : null),
        notify_matches: true,
      });
      setSavedSearch(true);
      setTimeout(() => setSavedSearch(false), 2500);
    } catch { /* ignore */ }
  };

  const handleReset = () => onFilterChange({ ...DEFAULT_FILTERS });

  // Clear only the filters inside the More Filters sheet (keeps City/Type/BHK/Budget/Furnishing)
  const clearAdvanced = () => onFilterChange({
    ...filters,
    city: 'all',
    parking: [],
    buildingType: [],
    amenities: [],
    floor: [],
    facing: [],
    possession: 'any',
  });

  // Removable summary of everything that is currently applied, so a filter can
  // be undone with one tap instead of scrolling back through the whole panel.
  const appliedChips: { key: string; label: string; clear: () => void }[] = [];
  const pushChip = (key: string, label: string, clear: () => void) =>
    appliedChips.push({ key, label, clear });

  if (filters.searchQuery.trim()) {
    pushChip('q', `“${filters.searchQuery.trim()}”`, () => set('searchQuery', ''));
  }
  if (filters.city !== 'all') {
    pushChip('city', CITY_LABEL[filters.city] ?? filters.city, () => set('city', 'all'));
  }
  if (filters.propertyType !== 'all') {
    pushChip('type', PROPERTY_TYPE_LABEL[filters.propertyType] ?? filters.propertyType,
      () => handlePropertyTypeChange('all'));
  }
  if (filters.listingType !== 'all') {
    pushChip('listing', filters.listingType === 'sell' ? 'Buy' : 'Rent', () => set('listingType', 'all'));
  }
  filters.bhk.forEach((key) =>
    pushChip(`bhk-${key}`, BHK_SHORT[key] ?? key, () => set('bhk', filters.bhk.filter((v) => v !== key))));
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    pushChip('budget',
      `${filters.minPrice === null ? '₹0' : formatPrice(filters.minPrice)} – ${filters.maxPrice === null ? 'Any' : formatPrice(filters.maxPrice)}`,
      () => onFilterChange({ ...filters, budget: 'any', minPrice: null, maxPrice: null }));
  } else if (filters.budget !== 'any') {
    pushChip('budget', BUDGET_SHORT[filters.budget] ?? filters.budget,
      () => onFilterChange({ ...filters, budget: 'any' }));
  }
  filters.furnishing.forEach((key) =>
    pushChip(`furnishing-${key}`, FURNISHING_SHORT[key] ?? key,
      () => set('furnishing', filters.furnishing.filter((v) => v !== key))));
  filters.constructionStatus.forEach((key) =>
    pushChip(`construction-${key}`, CONSTRUCTION_LABEL[key] ?? key,
      () => set('constructionStatus', filters.constructionStatus.filter((v) => v !== key))));
  if (filters.minArea !== null || filters.maxArea !== null) {
    pushChip('area',
      `Area ${filters.minArea === null ? '0' : formatAreaValue(filters.minArea)} – ${filters.maxArea === null ? 'Any' : formatAreaValue(filters.maxArea)} sq.ft`,
      () => onFilterChange({ ...filters, minArea: null, maxArea: null }));
  }
  if (advancedCount > 0) {
    pushChip('more', `More filters · ${advancedCount}`, clearAdvanced);
  }

  return (
    <div className="bg-white rounded-2xl p-4 md:p-6 border border-slate-200 shadow-sm space-y-5">
      {/* ── Quick category tabs — Buy / Rent / Plot-Land / Commercial ── */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-2xl">
        {CATEGORY_TABS.map((tab) => {
          const active = tab.kind === 'listing'
            ? (tab.value === 'sell'
                ? filters.listingType === 'sell' || filters.listingType === 'buy'
                : filters.listingType === tab.value)
            : filters.propertyType === tab.value;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (tab.kind === 'listing') {
                  set('listingType', active ? 'all' : (tab.value as ListingType));
                } else {
                  handlePropertyTypeChange(active ? 'all' : (tab.value as PropertyType));
                }
              }}
              className={`py-2.5 rounded-xl text-[11px] sm:text-xs font-bold transition cursor-pointer active:scale-[0.97] ${
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── Location search ── */}
      <div className="relative">
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={filters.searchQuery}
          onChange={(e) => set('searchQuery', e.target.value)}
          placeholder="Search by City, Location, or Project Name..."
          className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
        />
      </div>

      {/* Property Type */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-indigo-500" />
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Property Type</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_TYPE_CHIPS.map((opt) => (
            <Pill
              key={opt.value}
              active={filters.propertyType === opt.value}
              onClick={() => handlePropertyTypeChange(opt.value)}
            >
              {opt.label}
            </Pill>
          ))}
        </div>
      </div>

      {/* BHK chips — multi-select (hidden for Plot / Commercial) */}
      {showBhk && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Home className="w-3.5 h-3.5 text-indigo-500" />
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">BHK / Configuration</span>
            <span className="text-[10px] font-medium text-slate-400 normal-case tracking-normal">· select multiple</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {BHK_OPTIONS.map((opt) => (
              <Pill
                key={opt.value}
                active={filters.bhk.includes(opt.value)}
                onClick={() => toggleIn('bhk', opt.value)}
              >
                {opt.label}
              </Pill>
            ))}
          </div>
        </div>
      )}

      {/* Budget — ONE control: the slider holds the value, the pills below are
          just quick picks that move that same slider. */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <IndianRupee className="w-3.5 h-3.5 text-indigo-500" />
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Budget Range</span>
        </div>

        <RangeSlider
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={PRICE_STEP}
          lo={budgetLo}
          hi={budgetHi}
          format={formatPrice}
          onChange={(lo, hi) => onFilterChange({
            ...filters,
            budget: 'any',
            minPrice: lo > PRICE_MIN ? lo : null,
            maxPrice: hi < PRICE_MAX ? hi : null,
          })}
        />

        <div className="flex flex-wrap gap-2 pt-0.5">
          {BUDGET_OPTIONS.map((opt) => (
            <Pill
              key={opt.key}
              active={filters.budget === opt.key}
              onClick={() => applyBudgetBand(opt.key, opt.min, opt.max)}
            >
              {BUDGET_SHORT[opt.key] ?? opt.label}
            </Pill>
          ))}
        </div>
      </div>

      {/* Furnishing / Construction status — plain dropdowns.
          Furnishing is hidden for Plot / Land (a plot has no furnishing). */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {showFurnishing && (
          <SelectField
            icon={Sofa}
            label="Furnishing Status"
            placeholder="Unfurnished / Semi / Fully"
            value={filters.furnishing[0] ?? ''}
            options={FURNISHING_SELECT_OPTIONS}
            onChange={(v) => set('furnishing', v ? [v] : [])}
          />
        )}
        <SelectField
          icon={Building}
          label="Construction Status"
          placeholder="Ready to Move / Under Construction"
          value={filters.constructionStatus[0] ?? ''}
          options={CONSTRUCTION_SELECT_OPTIONS}
          onChange={(v) => set('constructionStatus', v ? [v] : [])}
        />
      </div>

      {/* Applied filters — one tap to remove, no scrolling back needed */}
      {appliedChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Applied</span>
          {appliedChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="inline-flex items-center gap-1 pl-2.5 pr-2 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer active:scale-95"
            >
              {chip.label}
              <X className="w-3 h-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={handleReset}
            className="text-[10px] font-bold text-slate-400 hover:text-rose-500 ml-0.5 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Primary CTA — filters apply live, this scrolls to the results */}
      <button
        type="button"
        onClick={scrollToResults}
        className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-2xl text-sm font-black shadow-lg shadow-indigo-200 transition cursor-pointer active:scale-[0.99]"
      >
        Search Properties
      </button>

      {/* Secondary row — advanced filters, results count, save & reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* More Filters */}
          <button
            onClick={() => setIsMoreOpen(true)}
            className="relative flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer active:scale-95"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> More Filters
            {advancedCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 bg-amber-400 text-slate-900 rounded-full text-[10px] font-black">
                {advancedCount}
              </span>
            )}
          </button>
        </div>

        {/* Results Counter & Reset */}
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-slate-500">
            Showing <strong className="text-slate-900">{totalResults}</strong>
          </span>
          <button
            onClick={handleSaveSearch}
            className={`flex items-center gap-1 font-bold px-3 py-1.5 rounded-xl border transition cursor-pointer ${
              savedSearch
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
            }`}
          >
            {savedSearch ? <Check className="w-3.5 h-3.5" /> : <BellPlus className="w-3.5 h-3.5" />}
            {savedSearch ? 'Search saved' : 'Save search'}
          </button>
          <button
            onClick={handleReset}
            className="flex items-center gap-1 text-slate-500 hover:text-indigo-600 font-medium transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* ── All-in-one scrollable "More Filters" sheet ─────────────────────── */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            className="bg-white w-full md:max-w-2xl max-h-[92vh] md:max-h-[88vh] rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab handle (mobile) */}
            <div className="pt-2.5 flex justify-center md:hidden shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-200" />
            </div>

            {/* Sheet header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-600" /> More Filters
                </h3>
                <p className="text-[11px] text-slate-400">
                  {advancedCount > 0 ? `${advancedCount} selected · ` : ''}Tap to select — no typing needed
                </p>
              </div>
              <div className="flex items-center gap-1">
                {advancedCount > 0 && (
                  <button
                    onClick={clearAdvanced}
                    className="text-[11px] font-bold text-slate-400 hover:text-rose-500 px-2 py-1 rounded-lg transition cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  onClick={() => setIsMoreOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-800 rounded-full hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {isPlot && (
                <p className="text-[11px] text-slate-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-snug">
                  Plot / land listings have no BHK, furnishing, amenities or floors, so those filters are hidden.
                </p>
              )}

              {/* City — the search box matches text, this narrows by city */}
              <SectionCard
                icon={MapPin}
                title="City"
                hint="Narrow down to one city"
                count={filters.city !== 'all' ? 1 : 0}
              >
                {CITY_OPTIONS.map((c) => (
                  <Chip
                    key={c.value}
                    active={filters.city === c.value}
                    onClick={() => set('city', filters.city === c.value ? 'all' : c.value)}
                  >
                    {c.label}
                  </Chip>
                ))}
              </SectionCard>

              {/* Area / Size — same dual-thumb slider as Budget */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="p-1.5 bg-white text-indigo-600 rounded-lg border border-indigo-100 shrink-0">
                    <Ruler className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 leading-tight">Area / Size</h4>
                    <p className="text-[10px] text-slate-400 font-medium">
                      In sq.ft — plots stored in sq.m / acres are converted automatically
                    </p>
                  </div>
                </div>
                <RangeSlider
                  min={AREA_MIN}
                  max={AREA_MAX}
                  step={AREA_STEP}
                  lo={areaLo}
                  hi={areaHi}
                  format={formatAreaValue}
                  onChange={(lo, hi) => onFilterChange({
                    ...filters,
                    minArea: lo > AREA_MIN ? lo : null,
                    maxArea: hi < AREA_MAX ? hi : null,
                  })}
                />
              </div>

              {/* 5. Parking Preference — not applicable to a plot / land */}
              {!isPlot && (
                <SectionCard icon={Car} title="Parking Preference" count={filters.parking.length}>
                  {PARKING_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.value}
                      active={filters.parking.includes(opt.value)}
                      onClick={() => toggleIn('parking', opt.value)}
                    >
                      {opt.label}
                    </Chip>
                  ))}
                </SectionCard>
              )}

              {/* 6. Society / Building Type — a plot has no society or building */}
              {!isPlot && (
                <SectionCard icon={Building} title="Society / Building Type" count={filters.buildingType.length}>
                  {BUILDING_TYPE_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.value}
                      active={filters.buildingType.includes(opt.value)}
                      onClick={() => toggleIn('buildingType', opt.value)}
                    >
                      {opt.label}
                    </Chip>
                  ))}
                </SectionCard>
              )}

              {/* 7. Society Amenities (swimming pool, gym, lift…) — hidden for plots */}
              {!isPlot && (
                <SectionCard
                  icon={Sparkles}
                  title="Society Amenities"
                  hint="Matches listings that have all selected amenities"
                  count={filters.amenities.length}
                >
                  <div className="grid grid-cols-2 gap-2 w-full">
                    {AMENITY_OPTIONS.map((label) => (
                      <CheckTile
                        key={label}
                        active={filters.amenities.includes(label)}
                        onClick={() => toggleIn('amenities', label)}
                      >
                        {label}
                      </CheckTile>
                    ))}
                  </div>
                </SectionCard>
              )}

              {/* 8. Floor Preference — a plot has no floor */}
              {!isPlot && (
                <SectionCard icon={Layers} title="Floor Preference" hint="Optional" count={filters.floor.length}>
                  {FLOOR_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.value}
                      active={filters.floor.includes(opt.value)}
                      onClick={() => toggleIn('floor', opt.value)}
                    >
                      {opt.label}
                    </Chip>
                  ))}
                </SectionCard>
              )}

              {/* 9. Facing / Vastu */}
              <SectionCard icon={Compass} title="Facing / Vastu" hint="Optional" count={filters.facing.length}>
                {FACING_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    active={filters.facing.includes(opt.value)}
                    onClick={() => toggleIn('facing', opt.value)}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </SectionCard>

              {/* 10. Possession / Purchase Timeline */}
              <SectionCard
                icon={CalendarClock}
                title="Possession Timeline"
                hint="Single select"
                count={filters.possession !== 'any' ? 1 : 0}
              >
                {POSSESSION_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    active={filters.possession === opt.value}
                    onClick={() => set('possession', filters.possession === opt.value ? 'any' : opt.value)}
                  >
                    {opt.label}
                  </Chip>
                ))}
              </SectionCard>
            </div>

            {/* Fixed bottom CTA */}
            <div
              className="px-5 py-4 border-t border-slate-100 bg-white shrink-0 flex items-center gap-3"
              style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
            >
              <button
                onClick={handleReset}
                className="px-4 py-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition shrink-0 cursor-pointer"
              >
                Reset
              </button>
              <button
                onClick={() => setIsMoreOpen(false)}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-black shadow-md shadow-indigo-200 transition cursor-pointer active:scale-[0.99]"
              >
                Show {totalResults} {totalResults === 1 ? 'Property' : 'Properties'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
