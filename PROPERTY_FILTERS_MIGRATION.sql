-- ===========================================================================
-- IndoProperty — Advanced Property Filters + Plot Area Units
-- Run this ONCE in the Supabase SQL editor (Project → SQL Editor → New query).
-- Safe to re-run: every statement is idempotent.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. New listing attribute columns used by the "More Filters" search sheet
-- ---------------------------------------------------------------------------

-- Plot / land area unit: 'sqft' | 'sqm' | 'acre'  (defaults to sq ft)
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS area_unit TEXT NOT NULL DEFAULT 'sqft';

-- Transaction / construction status: 'new_booking' | 'ready_to_move' | 'resale'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS construction_status TEXT;

-- Furnishing: 'unfurnished' | 'semi_furnished' | 'fully_furnished'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS furnishing TEXT;

-- Parking types (multi): 'covered' | 'open' | 'two_wheeler'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS parking TEXT[] NOT NULL DEFAULT '{}';

-- Society / building type (multi): 'gated' | 'standalone' | 'lift_only'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS building_type TEXT[] NOT NULL DEFAULT '{}';

-- Floor band: 'ground_lower' (1-4) | 'middle' (5-10) | 'higher' (11+)
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS floor_band TEXT;

-- Facing / Vastu: 'east' | 'west' | 'north' | 'south'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS facing TEXT;

-- Possession / purchase timeline: 'immediate' | '1_month' | '3_months' | '6_months'
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS possession_timeline TEXT;

-- ---------------------------------------------------------------------------
-- 2. Helpful indexes for the new filters
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS properties_owner_id_idx          ON public.properties (owner_id);
CREATE INDEX IF NOT EXISTS properties_construction_idx      ON public.properties (construction_status);
CREATE INDEX IF NOT EXISTS properties_furnishing_idx        ON public.properties (furnishing);
CREATE INDEX IF NOT EXISTS properties_facing_idx            ON public.properties (facing);
CREATE INDEX IF NOT EXISTS properties_amenities_gin_idx     ON public.properties USING GIN (amenities);
CREATE INDEX IF NOT EXISTS properties_parking_gin_idx       ON public.properties USING GIN (parking);
CREATE INDEX IF NOT EXISTS properties_building_type_gin_idx ON public.properties USING GIN (building_type);

-- ---------------------------------------------------------------------------
-- 3. Refresh the PostgREST schema cache so the new columns are picked up
--    immediately (otherwise the app still reports "column ... does not exist").
-- ---------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';

-- ===========================================================================
-- Done. Existing rows keep their defaults; new listings capture these fields
-- from the "List / Edit Property" form.
-- ===========================================================================
