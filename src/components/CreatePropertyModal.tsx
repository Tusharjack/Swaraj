import React, { useState, useEffect } from 'react';
import { Plus, X, Building, Upload, Edit3, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import type {
  Profile, Property, PropertyType, ListingType,
  AreaUnit, ConstructionStatus, FurnishingStatus, ParkingType, BuildingType, FloorBand, FacingDirection, PossessionTimeline,
} from '../types/database';
import {
  AREA_UNIT_OPTIONS, CONSTRUCTION_OPTIONS, FURNISHING_OPTIONS, PARKING_OPTIONS,
  BUILDING_TYPE_OPTIONS, AMENITY_OPTIONS, FLOOR_OPTIONS, FACING_OPTIONS, POSSESSION_OPTIONS,
} from '../constants/propertyOptions';

/** Small tap-to-select chip used across the attribute pickers. */
const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ${
      active ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white text-slate-600 border-slate-300 hover:border-indigo-400'
    }`}
  >
    {children}
  </button>
);

interface CreatePropertyModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: Profile;
  onSuccess: () => void;
  editingProperty?: Property | null;
}

export const CreatePropertyModal: React.FC<CreatePropertyModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSuccess,
  editingProperty
}) => {
  const isEditing = Boolean(editingProperty);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [propertyType, setPropertyType] = useState<PropertyType>('apartment');
  const [listingType, setListingType] = useState<ListingType>('sell');
  const [bedrooms, setBedrooms] = useState<number>(3);
  const [bathrooms, setBathrooms] = useState<number>(3);
  const [areaSqft, setAreaSqft] = useState<number | ''>('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('sqft');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [amenitiesInput, setAmenitiesInput] = useState('Swimming Pool, Gym, 24/7 Security, Power Backup, Parking');
  const [imageUrl, setImageUrl] = useState('');
  const [mediaList, setMediaList] = useState<string[]>([]);

  // Advanced filter attributes
  const [constructionStatus, setConstructionStatus] = useState<ConstructionStatus | ''>('');
  const [furnishing, setFurnishing] = useState<FurnishingStatus | ''>('');
  const [parking, setParking] = useState<ParkingType[]>([]);
  const [buildingType, setBuildingType] = useState<BuildingType[]>([]);
  const [floorBand, setFloorBand] = useState<FloorBand | ''>('');
  const [facing, setFacing] = useState<FacingDirection | ''>('');
  const [possession, setPossession] = useState<PossessionTimeline | ''>('');

  // Plot / land listings have no bedrooms or bathrooms — think like an Indian constructor
  const LAND_TYPES: PropertyType[] = ['plot', 'land'];
  const isLand = LAND_TYPES.includes(propertyType);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Pre-fill form when editing an existing property
  useEffect(() => {
    if (editingProperty) {
      setTitle(editingProperty.title || '');
      setDescription(editingProperty.description || '');
      setPrice(editingProperty.price ?? '');
      setPropertyType(editingProperty.property_type || 'apartment');
      setListingType(editingProperty.listing_type || 'sell');
      setBedrooms(editingProperty.bedrooms ?? 0);
      setBathrooms(editingProperty.bathrooms ?? 0);
      setAreaSqft(editingProperty.area_sqft ?? '');
      setAreaUnit(editingProperty.area_unit || 'sqft');
      setLocation(editingProperty.location || '');
      setCity(editingProperty.city || 'Mumbai');
      setAmenitiesInput((editingProperty.amenities || []).join(', '));
      setConstructionStatus(editingProperty.construction_status || '');
      setFurnishing(editingProperty.furnishing || '');
      setParking(editingProperty.parking || []);
      setBuildingType(editingProperty.building_type || []);
      setFloorBand(editingProperty.floor_band || '');
      setFacing(editingProperty.facing || '');
      setPossession(editingProperty.possession_timeline || '');
      const existingMedia = editingProperty.media?.map(m => m.url) || editingProperty.images || [];
      setMediaList(existingMedia);
    } else {
      // Reset for new property
      setTitle('');
      setDescription('');
      setPrice('');
      setPropertyType('apartment');
      setListingType('sell');
      setBedrooms(3);
      setBathrooms(3);
      setAreaSqft('');
      setAreaUnit('sqft');
      setLocation('');
      setCity('Mumbai');
      setAmenitiesInput('Swimming Pool, Gym, 24/7 Security, Power Backup, Parking');
      setConstructionStatus('');
      setFurnishing('');
      setParking([]);
      setBuildingType([]);
      setFloorBand('');
      setFacing('');
      setPossession('');
      setMediaList([]);
    }
    setErrorMsg(null);
    setUploadError(null);
  }, [editingProperty, isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    setUploadingImage(true);
    setUploadError(null);
    try {
      for (const file of files) {
        const uploadedUrl = await api.uploadPropertyImage(file);
        setMediaList(prev => [...prev, uploadedUrl]);
      }
    } catch (err: any) {
      console.error('Image upload error:', err);
      setUploadError(
        `Image upload failed: ${err?.message || 'Unknown error'}. ` +
        `Check that the Supabase "properties" storage bucket exists and is set to public.`
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (imageUrl.trim()) {
      setMediaList([...mediaList, imageUrl.trim()]);
      setImageUrl('');
    }
  };

  const handleRemoveImage = (idx: number) => {
    setMediaList(mediaList.filter((_, i) => i !== idx));
  };

  const toggleIn = <T,>(list: T[], setList: (v: T[]) => void, value: T) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  // Toggle a standard amenity in/out of the comma-separated amenities field.
  const toggleAmenity = (label: string) => {
    const current = amenitiesInput.split(',').map((a) => a.trim()).filter(Boolean);
    const next = current.includes(label)
      ? current.filter((a) => a !== label)
      : [...current, label];
    setAmenitiesInput(next.join(', '));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title || !price || !areaSqft || !location) {
      setErrorMsg('Please fill in all required fields (Title, Price, Area, Location).');
      return;
    }

    setLoading(true);
    try {
      // A plot / land listing has no furnishing, amenities, parking, society
      // or floor — never save those, even if a value was picked earlier.
      const amenities = isLand
        ? []
        : amenitiesInput.split(',').map(a => a.trim()).filter(Boolean);
      const finalFurnishing = isLand ? undefined : (furnishing || undefined);
      const finalParking = isLand ? [] : parking;
      const finalBuildingType = isLand ? [] : buildingType;
      const finalFloorBand = isLand ? undefined : (floorBand || undefined);
      const finalMedia = mediaList.length > 0
        ? mediaList
        : ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200'];

      const finalBedrooms = isLand ? 0 : Number(bedrooms);
      const finalBathrooms = isLand ? 0 : Number(bathrooms);

      if (isEditing && editingProperty) {
        await api.updateProperty(editingProperty.id, {
          title,
          description,
          price: Number(price),
          property_type: propertyType,
          listing_type: listingType,
          bedrooms: finalBedrooms,
          bathrooms: finalBathrooms,
          area_sqft: Number(areaSqft),
          area_unit: areaUnit,
          location,
          city,
          amenities,
          construction_status: constructionStatus || undefined,
          furnishing: finalFurnishing,
          parking: finalParking,
          building_type: finalBuildingType,
          floor_band: finalFloorBand,
          facing: facing || undefined,
          possession_timeline: possession || undefined,
          images: finalMedia,
        });
      } else {
        await api.createProperty(
          {
            title,
            description,
            price: Number(price),
            property_type: propertyType,
            listing_type: listingType,
            bedrooms: finalBedrooms,
            bathrooms: finalBathrooms,
            area_sqft: Number(areaSqft),
            area_unit: areaUnit,
            location,
            city,
            status: 'available',
            owner_id: currentUser.id,
            featured: true,
            amenities,
            construction_status: constructionStatus || undefined,
            furnishing: furnishing || undefined,
            parking,
            building_type: buildingType,
            floor_band: floorBand || undefined,
            facing: facing || undefined,
            possession_timeline: possession || undefined,
          },
          finalMedia
        );
      }

      setTitle('');
      setDescription('');
      setPrice('');
      setLocation('');
      setMediaList([]);

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Property save error:', err);
      setErrorMsg(
        err.message ||
        'Could not save property. Please check your inputs or Supabase connection.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-600 rounded-xl">
              {isEditing ? <Edit3 className="w-5 h-5" /> : <Building className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-lg">{isEditing ? 'Edit Property' : 'List New Property'}</h3>
              <p className="text-xs text-slate-300">
                {isEditing ? 'Update your property listing details' : 'Publish property directly to IndoProperty customer discovery'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl font-bold">✕</button>
        </div>

        {/* Property error */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs leading-relaxed space-y-1">
            <div className="flex items-center justify-between font-bold text-rose-700 text-sm">
              <span>❌ Database / Publishing Error</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-800 font-bold">✕</button>
            </div>
            <p className="font-mono bg-white/80 p-2 rounded-lg border border-rose-100 text-rose-800 overflow-x-auto">{errorMsg}</p>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Property Title</label>
            <input
              type="text" required value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Skyline Azure 4BHK Sea-Facing Penthouse"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Listing Type</label>
              <select value={listingType} onChange={(e) => setListingType(e.target.value as ListingType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500">
                <option value="sell">Sell / Sale</option>
                <option value="rent">Rent</option>
                <option value="lease">Lease</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Property Type</label>
              <select value={propertyType} onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500">
                <option value="apartment">Apartment</option>
                <option value="villa">Villa</option>
                <option value="penthouse">Penthouse</option>
                <option value="plot">Plot</option>
                <option value="commercial">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Price (₹ INR)</label>
              <input type="number" required value={price} onChange={(e) => setPrice(Number(e.target.value))}
                placeholder="48500000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Area</label>
              <div className="flex gap-1.5">
                <input type="number" required value={areaSqft} onChange={(e) => setAreaSqft(Number(e.target.value))}
                  placeholder="4200"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 font-mono" />
                <select value={areaUnit} onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                  className="px-2 py-2 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500 bg-white">
                  {AREA_UNIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className={`grid gap-3 ${isLand ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Bedrooms (BHK)</label>
                <input type="number" value={bedrooms} onChange={(e) => setBedrooms(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500" />
              </div>
            )}
            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Bathrooms</label>
                <input type="number" value={bathrooms} onChange={(e) => setBathrooms(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500" />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Location / Locality</label>
              <input type="text" required value={location} onChange={(e) => setLocation(e.target.value)}
                placeholder="Worli Sea Face"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">City</label>
              <input type="text" required value={city} onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500" />
            </div>
            {isLand && (
              <div className="col-span-1 md:col-span-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Plot / Land listings don’t require BHK or bathroom details.
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Description</label>
            <textarea rows={3} required value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide a compelling overview of the property, highlights, and finishes..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 resize-none" />
          </div>

          {!isLand && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Amenities (tap to select)</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {AMENITY_OPTIONS.map((a) => (
                  <Chip
                    key={a}
                    active={amenitiesInput.split(',').map((s) => s.trim()).includes(a)}
                    onClick={() => toggleAmenity(a)}
                  >
                    {a}
                  </Chip>
                ))}
              </div>
              <input type="text" value={amenitiesInput} onChange={(e) => setAmenitiesInput(e.target.value)}
                placeholder="Or type extra amenities, comma separated"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500" />
            </div>
          )}

          {/* Advanced attributes (mirror the search filters). Plot / land only
              needs the transaction status, facing and possession details. */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Transaction Status</label>
              <div className="flex flex-wrap gap-1.5">
                {CONSTRUCTION_OPTIONS.map((o) => (
                  <Chip key={o.value} active={constructionStatus === o.value}
                    onClick={() => setConstructionStatus(constructionStatus === o.value ? '' : o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>

            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Furnishing</label>
                <div className="flex flex-wrap gap-1.5">
                  {FURNISHING_OPTIONS.map((o) => (
                    <Chip key={o.value} active={furnishing === o.value}
                      onClick={() => setFurnishing(furnishing === o.value ? '' : o.value)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Parking</label>
                <div className="flex flex-wrap gap-1.5">
                  {PARKING_OPTIONS.map((o) => (
                    <Chip key={o.value} active={parking.includes(o.value)}
                      onClick={() => toggleIn(parking, setParking, o.value)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Society / Building Type</label>
                <div className="flex flex-wrap gap-1.5">
                  {BUILDING_TYPE_OPTIONS.map((o) => (
                    <Chip key={o.value} active={buildingType.includes(o.value)}
                      onClick={() => toggleIn(buildingType, setBuildingType, o.value)}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            {!isLand && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Floor Preference</label>
                <div className="flex flex-wrap gap-1.5">
                  {FLOOR_OPTIONS.filter((o) => o.value !== 'exclude_top').map((o) => (
                    <Chip key={o.value} active={floorBand === o.value}
                      onClick={() => setFloorBand(floorBand === o.value ? '' : (o.value as FloorBand))}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Facing / Vastu</label>
              <div className="flex flex-wrap gap-1.5">
                {FACING_OPTIONS.map((o) => (
                  <Chip key={o.value} active={facing === o.value}
                    onClick={() => setFacing(facing === o.value ? '' : o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Possession Timeline</label>
              <div className="flex flex-wrap gap-1.5">
                {POSSESSION_OPTIONS.map((o) => (
                  <Chip key={o.value} active={possession === o.value}
                    onClick={() => setPossession(possession === o.value ? '' : o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          {/* Media Upload */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Property Photos
            </label>

            {/* Upload error */}
            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
                <span>❌ {uploadError}</span>
                <button type="button" onClick={() => setUploadError(null)} className="text-rose-500 font-bold shrink-0">✕</button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className={`relative border-2 border-dashed rounded-xl p-3 text-center transition cursor-pointer flex items-center justify-center gap-2 text-xs font-bold
                ${uploadingImage ? 'border-indigo-400 bg-indigo-100 text-indigo-400' : 'border-indigo-200 hover:border-indigo-500 bg-indigo-50/40 text-indigo-700'}`}>
                <input
                  type="file" accept="image/*" multiple
                  onChange={handleFileUpload}
                  disabled={uploadingImage}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <Upload className="w-4 h-4 text-indigo-600" />
                {uploadingImage ? 'Uploading...' : 'Upload Photo Files'}
              </div>

              <div className="flex gap-2">
                <input
                  type="url" value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste photo URL"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
                />
                <button type="button" onClick={handleAddImageUrl}
                  className="px-3 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {mediaList.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                {mediaList.map((url, i) => (
                  <div key={i} className="relative w-20 h-14 rounded-lg overflow-hidden border shrink-0 group">
                    <img src={url} alt={`Media ${i}`} className="w-full h-full object-cover" />
                    <button type="button" onClick={() => handleRemoveImage(i)}
                      className="absolute top-1 right-1 p-0.5 bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t flex justify-end gap-3">
            <button type="button" onClick={onClose}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading || uploadingImage}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-200 transition disabled:opacity-50">
              {loading ? (isEditing ? 'Saving...' : 'Publishing...') : (isEditing ? 'Save Changes' : 'Publish Property')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
