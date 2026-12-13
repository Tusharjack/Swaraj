import { supabase, isSupabaseConfigured, uploadFileToSupabase } from '../lib/supabase';
import type { Property, PropertyType, ListingType, Profile } from '../types/database';
import { BUDGET_OPTIONS, matchBhk, type BhkKey } from '../constants/propertyOptions';
import { STORAGE_KEYS, getLocalState, setLocalState } from './storage';
import { authService } from './authService';

/** Full set of filters accepted by getProperties (all optional). */
export interface PropertyQuery {
  city?: string;
  propertyType?: PropertyType | 'all';
  listingType?: ListingType | 'all';
  minPrice?: number | null;
  maxPrice?: number | null;
  minArea?: number | null;
  maxArea?: number | null;
  bedrooms?: number | 'any';
  bhk?: BhkKey[];
  budget?: string;
  constructionStatus?: string[];
  furnishing?: string[];
  parking?: string[];
  buildingType?: string[];
  amenities?: string[];
  floor?: string[];
  facing?: string[];
  possession?: string;
  searchQuery?: string;
  ownerId?: string;
  status?: string;
}

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

/** Enrich a raw DB property row with its owner profile when available. */
function enrichProperty(row: any, profiles: Profile[]): Property {
  const p = row as Property;
  if (!p.owner && p.owner_id) {
    const ownerProf = profiles.find(pr => pr.id === p.owner_id);
    if (ownerProf) return { ...p, owner: ownerProf };
  }
  // Normalise media: if DB returned an images[] column but no media join, synthesise media array
  if ((!p.media || p.media.length === 0) && (p as any).images?.length > 0) {
    return {
      ...p,
      media: (p as any).images.map((url: string, idx: number) => ({
        id: `media-${p.id}-${idx}`,
        created_at: p.created_at,
        property_id: p.id,
        url,
        media_type: 'image' as const,
        is_cover: idx === 0,
        display_order: idx + 1
      }))
    };
  }
  return p;
}

// Plot / land areas are often stored in sq.m or acres, so normalise everything
// to sq.ft before comparing against the Area / Size range filter.
const SQFT_PER_UNIT: Record<string, number> = { sqft: 1, sqm: 10.7639, acre: 43560 };
const areaInSqft = (p: Property): number =>
  (p.area_sqft || 0) * (SQFT_PER_UNIT[p.area_unit || 'sqft'] ?? 1);

// ---------------------------------------------------------------------------
// SERVICE
// ---------------------------------------------------------------------------

export const propertyService = {
  /**
   * Fetch published properties. When Supabase is configured this is the SOLE
   * source — no localStorage merge. This ensures customers on any device see
   * the same data as the publisher.
   */
  async getProperties(filters?: PropertyQuery): Promise<Property[]> {
    if (!isSupabaseConfigured) {
      throw new Error(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
      );
    }

    // Auto-expire any featured listings whose featured_until has passed
    try { await supabase.rpc('expire_featured_boosted'); } catch (_e) { /* non-fatal */ }

    let query = supabase
      .from('properties')
      .select('*, owner:profiles(*), media:property_media(*)');

    // Apply server-side filters
    if (filters?.ownerId) {
      query = query.eq('owner_id', filters.ownerId);
    }
    if (filters?.city && filters.city !== 'all') {
      query = query.ilike('city', `%${filters.city}%`);
    }
    if (filters?.propertyType && filters.propertyType !== 'all') {
      if (filters.propertyType === 'apartment' || filters.propertyType === 'flat') {
        query = query.in('property_type', ['apartment', 'flat']);
      } else if (filters.propertyType === 'penthouse' || filters.propertyType === 'villa') {
        query = query.in('property_type', ['penthouse', 'villa']);
      } else {
        query = query.eq('property_type', filters.propertyType);
      }
    }
    if (filters?.listingType && filters.listingType !== 'all') {
      if (filters.listingType === 'sell' || filters.listingType === 'buy') {
        query = query.in('listing_type', ['sell', 'buy']);
      } else {
        query = query.eq('listing_type', filters.listingType);
      }
    }
    if (filters?.status) {
      if (filters.status === 'active' || filters.status === 'available') {
        query = query.in('status', ['active', 'available']);
      } else {
        query = query.eq('status', filters.status);
      }
    }
    if (filters?.minPrice) query = query.gte('price', filters.minPrice);
    if (filters?.maxPrice) query = query.lte('price', filters.maxPrice);
    if (filters?.bedrooms && filters.bedrooms !== 'any') {
      query = query.gte('bedrooms', Number(filters.bedrooms));
    }

    const { data, error } = await query
      .order('featured', { ascending: false })    // featured listings first
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to load properties: ${error.message}`);
    }

    const profiles = data
      ? data.flatMap((row: any) => (row.owner ? [row.owner as Profile] : []))
      : [];

    let list: Property[] = (data ?? []).map((row: any) => enrichProperty(row, profiles));

    // Client-side text search (can't easily do full-text server-side without fts index)
    if (filters?.searchQuery) {
      const q = filters.searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    // ── Advanced filters (attribute columns) ────────────────────────────────
    // Applied client-side because they live on optional / array columns and
    // the result set is already fetched. All selections are "match any"
    // except amenities, which requires every selected amenity to be present.
    list = list.filter((p) => {
      if (filters?.bhk?.length && !matchBhk(p.bedrooms, filters.bhk)) return false;

      if (filters?.budget && filters.budget !== 'any') {
        const band = BUDGET_OPTIONS.find((b) => b.key === filters.budget);
        if (band && (p.price < band.min || p.price > band.max)) return false;
      }

      // Area / size range — compared in sq.ft so plots (acres / sq.m) are fair
      if (filters?.minArea && areaInSqft(p) < filters.minArea) return false;
      if (filters?.maxArea && areaInSqft(p) > filters.maxArea) return false;

      if (filters?.constructionStatus?.length &&
          !filters.constructionStatus.includes(p.construction_status || '')) return false;

      if (filters?.furnishing?.length &&
          !filters.furnishing.includes(p.furnishing || '')) return false;

      if (filters?.parking?.length &&
          !filters.parking.some((k) => (p.parking || []).includes(k as any))) return false;

      if (filters?.buildingType?.length &&
          !filters.buildingType.some((k) => (p.building_type || []).includes(k as any))) return false;

      if (filters?.amenities?.length) {
        const own = (p.amenities || []).map((a) => a.toLowerCase());
        if (!filters.amenities.every((a) => own.includes(a.toLowerCase()))) return false;
      }

      if (filters?.floor?.length) {
        const bands = filters.floor.filter((f) => f !== 'exclude_top');
        if (bands.length && !(p.floor_band && bands.includes(p.floor_band))) return false;
        // "Exclude Top Floor" — treat the highest band (11th+) as a proxy for top floor
        if (filters.floor.includes('exclude_top') && p.floor_band === 'higher') return false;
      }

      if (filters?.facing?.length && !filters.facing.includes(p.facing || '')) return false;

      if (filters?.possession && filters.possession !== 'any' &&
          p.possession_timeline !== filters.possession) return false;

      return true;
    });

    return list;
  },

  /** Public count of properties posted by a given owner — visible to everyone. */
  async getOwnerPropertyCount(ownerId: string): Promise<number> {
    if (!isSupabaseConfigured || !ownerId) return 0;
    const { count, error } = await supabase
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', ownerId);
    if (error) {
      console.error('Failed to count owner properties:', error.message);
      return 0;
    }
    return count ?? 0;
  },

  async getPropertyById(id: string): Promise<Property | null> {
    if (!id) return null;

    if (!isSupabaseConfigured) {
      throw new Error(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
      );
    }

    const { data, error } = await supabase
      .from('properties')
      .select('*, owner:profiles(*), media:property_media(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load property: ${error.message}`);
    }
    if (!data) return null;

    return enrichProperty(data, data.owner ? [data.owner as Profile] : []);
  },

  /**
   * Create a property. owner_id MUST be the authenticated Supabase auth.uid().
   * Throws if not authenticated or if Supabase insert fails.
   */
  async createProperty(
    propertyData: Omit<Property, 'id' | 'created_at' | 'updated_at' | 'views_count' | 'owner' | 'media'>,
    imageUrls: string[]
  ): Promise<Property> {
    if (!isSupabaseConfigured) {
      throw new Error(
        'Supabase is not configured. Cannot create property. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
      );
    }

    const currentUser = await authService.getCurrentUser();
    if (!currentUser) {
      throw new Error('You must be logged in to create a property.');
    }

    // Always use the authenticated user's real Supabase UUID — never a fake/local ID
    const ownerId = currentUser.id;

    const { data, error } = await supabase
      .from('properties')
      .insert({
        title: propertyData.title,
        description: propertyData.description,
        price: propertyData.price,
        property_type: propertyData.property_type,
        listing_type: propertyData.listing_type,
        bedrooms: propertyData.bedrooms,
        bathrooms: propertyData.bathrooms,
        area_sqft: propertyData.area_sqft,
        location: propertyData.location,
        city: propertyData.city,
        owner_id: ownerId,
        status: propertyData.status || 'available',
        amenities: propertyData.amenities ?? [],
        featured: propertyData.featured ?? false,
        // Advanced filter attributes
        area_unit: propertyData.area_unit || 'sqft',
        construction_status: propertyData.construction_status ?? null,
        furnishing: propertyData.furnishing ?? null,
        parking: propertyData.parking ?? [],
        building_type: propertyData.building_type ?? [],
        floor_band: propertyData.floor_band ?? null,
        facing: propertyData.facing ?? null,
        possession_timeline: propertyData.possession_timeline ?? null,
        // Store URLs in the images[] column too — this is the fallback
        // that PropertyCard uses if the property_media join returns nothing
        images: imageUrls.length > 0 ? imageUrls : []
      })
      .select()
      .single();

    if (error) {
      throw new Error(
        `Failed to create property: ${error.message}${error.details ? ` (${error.details})` : ''}`
      );
    }

    // Also insert into property_media for the full media join
    if (imageUrls.length > 0) {
      const { error: mediaError } = await supabase.from('property_media').insert(
        imageUrls.map((url, idx) => ({
          property_id: data.id,
          url,
          media_type: 'image',
          display_order: idx + 1
          // Note: is_cover intentionally omitted — old schema may not have it
        }))
      );
      if (mediaError) {
        // Non-fatal: images are already saved in properties.images[]
        // so they will still display via the enrichProperty fallback
        console.error('property_media insert error (non-fatal):', mediaError.message);
      }
    }

    // Return the full row with owner and media joined
    const created = await this.getPropertyById(data.id);
    return created ?? (data as Property);
  },

  async updatePropertyStatus(id: string, status: Property['status']): Promise<void> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { error } = await supabase
      .from('properties')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      throw new Error(`Failed to update property status: ${error.message}`);
    }
  },

  /**
   * Update an existing property. Only the owner (or an admin via RLS) can edit.
   * Accepts a partial set of fields so the UI can update just price, title, etc.
   */
  async updateProperty(
    id: string,
    updates: Partial<Omit<Property, 'id' | 'created_at' | 'updated_at' | 'views_count' | 'owner' | 'media'>> & {
      images?: string[];
    }
  ): Promise<Property> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured. Cannot update property.');
    }

    const currentUser = await authService.getCurrentUser();
    if (!currentUser) {
      throw new Error('You must be logged in to edit a property.');
    }

    const payload: Record<string, any> = { ...updates, updated_at: new Date().toISOString() };
    // Remove undefined fields to avoid wiping columns
    Object.keys(payload).forEach((k) => {
      if (payload[k] === undefined) delete payload[k];
    });

    const { data, error } = await supabase
      .from('properties')
      .update(payload)
      .eq('id', id)
      .select('*, owner:profiles(*), media:property_media(*)')
      .single();

    if (error) {
      throw new Error(`Failed to update property: ${error.message}`);
    }

    // If media URLs were provided, refresh the property_media rows
    if (updates.images && updates.images.length > 0) {
      const { error: mediaError } = await supabase
        .from('property_media')
        .delete()
        .eq('property_id', id);
      if (!mediaError) {
        await supabase.from('property_media').insert(
          updates.images.map((url, idx) => ({
            property_id: id,
            url,
            media_type: 'image',
            display_order: idx + 1,
          }))
        );
      }
    }

    const updated = await this.getPropertyById(id);
    return updated ?? (data as Property);
  },

  async toggleSaveProperty(propertyId: string): Promise<boolean> {
    if (!isSupabaseConfigured) {
      // localStorage-only fallback for saved/favourites (UI state, not published content)
      const saved = getLocalState<string[]>(STORAGE_KEYS.SAVED_PROPERTIES, []);
      const isSaved = saved.includes(propertyId);
      setLocalState(
        STORAGE_KEYS.SAVED_PROPERTIES,
        isSaved ? saved.filter((id) => id !== propertyId) : [...saved, propertyId]
      );
      return !isSaved;
    }

    const currentUser = await authService.getCurrentUser();
    if (!currentUser) {
      throw new Error('You must be logged in to save properties.');
    }

    const { data: existing } = await supabase
      .from('saved_properties')
      .select('id')
      .eq('property_id', propertyId)
      .eq('user_id', currentUser.id)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('saved_properties')
        .delete()
        .eq('property_id', propertyId)
        .eq('user_id', currentUser.id);
      // Update local cache for instant UI feedback
      const saved = getLocalState<string[]>(STORAGE_KEYS.SAVED_PROPERTIES, []);
      setLocalState(STORAGE_KEYS.SAVED_PROPERTIES, saved.filter((id) => id !== propertyId));
      return false;
    } else {
      await supabase
        .from('saved_properties')
        .insert({ property_id: propertyId, user_id: currentUser.id });
      const saved = getLocalState<string[]>(STORAGE_KEYS.SAVED_PROPERTIES, []);
      setLocalState(STORAGE_KEYS.SAVED_PROPERTIES, [...saved, propertyId]);
      return true;
    }
  },

  async getSavedPropertyIds(): Promise<string[]> {
    if (!isSupabaseConfigured) {
      return getLocalState<string[]>(STORAGE_KEYS.SAVED_PROPERTIES, []);
    }
    const currentUser = await authService.getCurrentUser();
    if (!currentUser) return [];

    const { data, error } = await supabase
      .from('saved_properties')
      .select('property_id')
      .eq('user_id', currentUser.id);

    if (error) {
      console.error('Failed to fetch saved property IDs:', error.message);
      return getLocalState<string[]>(STORAGE_KEYS.SAVED_PROPERTIES, []);
    }

    const ids = (data ?? []).map((r: any) => r.property_id).filter(Boolean);
    setLocalState(STORAGE_KEYS.SAVED_PROPERTIES, ids);
    return ids;
  },

  async incrementPropertyViews(propertyId: string): Promise<void> {
    if (!isSupabaseConfigured || !propertyId) return;
    // Fire-and-forget view count increment; errors are non-fatal
    try {
      const { error: rpcError } = await supabase.rpc('increment_property_views', { prop_id: propertyId });
      if (rpcError) {
        // RPC may not exist — fall back to manual increment
        const { data } = await supabase
          .from('properties')
          .select('views_count')
          .eq('id', propertyId)
          .maybeSingle();
        if (data) {
          await supabase
            .from('properties')
            .update({ views_count: (data.views_count || 0) + 1 })
            .eq('id', propertyId);
        }
      }
    } catch (_err) {
      // Non-fatal — view count failures should never break the app
    }
  },

  async uploadPropertyImage(imageFile: File): Promise<string> {
    return uploadFileToSupabase('properties', imageFile);
  },

  async deleteProperty(propertyId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('properties').delete().eq('id', propertyId);
      if (error) {
        console.error('Supabase deleteProperty error:', error.message);
      }
    }
    const cached = getLocalState<Property[]>(STORAGE_KEYS.PROPERTIES, []);
    const filtered = cached.filter(p => p.id !== propertyId);
    setLocalState(STORAGE_KEYS.PROPERTIES, filtered);
  }
};
