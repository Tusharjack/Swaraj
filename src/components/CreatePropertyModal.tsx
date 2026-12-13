import React, { useState, useEffect } from 'react';
import { Plus, X, AlertCircle, ChevronLeft, ChevronDown, ImagePlus, MapPin, IndianRupee, Phone } from 'lucide-react';
import { api } from '../services/api';
import type {
  Profile, Property, PropertyType, ListingType,
  AreaUnit, ConstructionStatus, FurnishingStatus, ParkingType, BuildingType, FloorBand, FacingDirection, PossessionTimeline,
} from '../types/database';
import {
  AREA_UNIT_OPTIONS, CONSTRUCTION_OPTIONS, FURNISHING_OPTIONS, PARKING_OPTIONS,
  BUILDING_TYPE_OPTIONS, AMENITY_OPTIONS, FLOOR_OPTIONS, FACING_OPTIONS, POSSESSION_OPTIONS,
} from '../constants/propertyOptions';

/** Tap-to-select pill used across the Post Property form. */
const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap transition cursor-pointer active:scale-95 ${
      active
        ? 'bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-200'
        : 'bg-white text-slate-600 border-slate-300 hover:border-indigo-400 hover:text-indigo-600'
    }`}
  >
    {children}
  </button>
);

// Property types offered when posting — matches the DB property_type union.
const POST_TYPE_OPTIONS: { value: PropertyType; label: string }[] = [
  { value: 'apartment', label: 'Apartment / Flat' },
  { value: 'villa', label: 'House / Villa' },
  { value: 'plot', label: 'Plot / Land' },
  { value: 'penthouse', label: 'Penthouse' },
  { value: 'commercial', label: 'Commercial' },
];

const POST_TYPE_LABEL: Record<string, string> = {
  flat: 'Flat',
  apartment: 'Apartment',
  villa: 'House / Villa',
  penthouse: 'Penthouse',
  plot: 'Plot / Land',
  land: 'Land',
  commercial: 'Commercial Space',
  farmhouse: 'Farmhouse',
};

// BHK picker — value is the bedroom count (Studio = 0)
const BHK_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: '1 BHK' },
  { value: 2, label: '2 BHK' },
  { value: 3, label: '3 BHK' },
  { value: 4, label: '4 BHK' },
  { value: 5, label: '5+ BHK' },
  { value: 0, label: 'Studio' },
];

// Plot / land has no BHK, furnishing, parking, amenities or floors.
const LAND_TYPES: PropertyType[] = ['plot', 'land'];

const SECTION_LABEL = 'text-[11px] font-bold text-slate-500 uppercase tracking-wider';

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
  const isLand = LAND_TYPES.includes(propertyType);
  const isCommercial = propertyType === 'commercial';
  // BHK + furnishing are hidden for plot/land; BHK also hidden for commercial.
  const showBhk = !isLand && !isCommercial;
  const showFurnishing = !isLand;
  const [phone, setPhone] = useState('');
  const [showMore, setShowMore] = useState(false);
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
    setPhone(currentUser.phone || '');
    // Editing shows every field straight away; a new post stays simple.
    if (editingProperty) setShowMore(true);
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
    if (!price || !areaSqft || !location) {
      setErrorMsg('Please fill in the Location, Expected Price and Area.');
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

      // Title / description are optional on the quick-post form — build a
      // sensible one from the picked attributes when the user leaves them blank.
      const bhkLabel = isLand ? '' : (Number(bedrooms) === 0 ? 'Studio' : `${Number(bedrooms)} BHK`);
      const autoTitle = [bhkLabel, POST_TYPE_LABEL[propertyType], 'in', location].filter(Boolean).join(' ');
      const finalTitle = title.trim() || autoTitle;
      const finalDescription = description.trim() ||
        `${finalTitle}. Contact the owner on IndoProperty for site visits and more details.`;

      if (isEditing && editingProperty) {
        await api.updateProperty(editingProperty.id, {
          title: finalTitle,
          description: finalDescription,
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
            title: finalTitle,
            description: finalDescription,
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
            furnishing: finalFurnishing,
            parking: finalParking,
            building_type: finalBuildingType,
            floor_band: finalFloorBand,
            facing: facing || undefined,
            possession_timeline: possession || undefined,
          },
          finalMedia
        );
      }

      // Keep the owner's contact number in sync so buyers can reach them.
      const cleanPhone = phone.trim();
      if (cleanPhone && cleanPhone !== (currentUser.phone || '')) {
        try {
          await api.updateProfile(currentUser.id, { phone: cleanPhone });
        } catch (profileErr) {
          console.warn('Phone update failed:', profileErr);
        }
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
    <div className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
      <div className="bg-slate-50 w-full sm:max-w-xl max-h-full sm:max-h-[92vh] sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col">
        {/* Header — back arrow + title */}
        <div className="px-4 py-3.5 bg-white border-b border-slate-200 flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 transition cursor-pointer active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-black text-lg text-slate-900">
            {isEditing ? 'Edit Property' : 'Post Property'}
          </h3>
        </div>

        {/* Error */}
        {errorMsg && (
          <div className="mx-4 mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs leading-relaxed space-y-1 shrink-0">
            <div className="flex items-center justify-between font-bold text-rose-700 text-sm">
              <span>Database / Publishing Error</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-800 font-bold">✕</button>
            </div>
            <p className="font-mono bg-white/80 p-2 rounded-lg border border-rose-100 text-rose-800 overflow-x-auto">{errorMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* For Sale / For Rent */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-2xl">
            {([['sell', 'For Sale'], ['rent', 'For Rent']] as const).map(([value, label]) => {
              const active = value === 'sell'
                ? listingType === 'sell' || listingType === 'buy'
                : listingType === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setListingType(value as ListingType)}
                  className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer active:scale-[0.98] ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Property Type */}
          <div className="space-y-2">
            <p className={SECTION_LABEL}>Property Type</p>
            <div className="flex flex-wrap gap-2">
              {POST_TYPE_OPTIONS.map((o) => (
                <Chip key={o.value} active={propertyType === o.value} onClick={() => setPropertyType(o.value)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>

          {/* BHK / Configuration */}
          {showBhk && (
            <div className="space-y-2">
              <p className={SECTION_LABEL}>BHK / Configuration</p>
              <div className="flex flex-wrap gap-2">
                {BHK_OPTIONS.map((o) => (
                  <Chip
                    key={o.label}
                    active={Number(bedrooms) === o.value}
                    onClick={() => {
                      setBedrooms(o.value);
                      // Sensible default so buyers see matching bath counts.
                      setBathrooms(o.value === 0 ? 1 : o.value);
                    }}
                  >
                    {o.label}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {isLand && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              Plot / land listings don’t need BHK, furnishing or society details.
            </div>
          )}

          {/* Location */}
          <div className="space-y-2">
            <p className={SECTION_LABEL}>Location</p>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500 pointer-events-none" />
              <input
                type="text" required value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Enter City, Locality, or Society Name"
                className="w-full pl-10 pr-3.5 py-3 rounded-2xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Price + Area */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5">
              <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <IndianRupee className="w-3 h-3" /> Expected Price (₹)
              </label>
              <input
                type="number" required value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="Enter Amount"
                className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none mt-0.5 font-mono"
              />
            </div>
            <div className="rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Super Built-up Area
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number" required value={areaSqft}
                  onChange={(e) => setAreaSqft(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="Enter Area"
                  className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none mt-0.5 font-mono"
                />
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                  aria-label="Area unit"
                  className="text-[11px] font-bold text-indigo-600 bg-transparent focus:outline-none cursor-pointer shrink-0"
                >
                  {AREA_UNIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Photos & video */}
          <div className="space-y-2">
            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
                <span>{uploadError}</span>
                <button type="button" onClick={() => setUploadError(null)} className="text-rose-500 font-bold shrink-0">✕</button>
              </div>
            )}

            <div className={`relative rounded-2xl border-2 border-dashed px-4 py-6 flex flex-col items-center justify-center gap-1 text-center transition cursor-pointer
              ${uploadingImage ? 'border-indigo-400 bg-indigo-100' : 'border-slate-300 bg-white hover:border-indigo-500 hover:bg-indigo-50/40'}`}>
              <input
                type="file" accept="image/*" multiple
                onChange={handleFileUpload}
                disabled={uploadingImage}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />
              <ImagePlus className="w-7 h-7 text-indigo-600" />
              <p className="text-sm font-bold text-slate-800">
                {uploadingImage ? 'Uploading...' : 'Upload Property Photos & Video'}
              </p>
              <p className="text-[11px] text-slate-500">Add photos of rooms, balcony, exterior</p>
            </div>

            <div className="flex gap-2">
              <input
                type="url" value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Or paste a photo URL"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button" onClick={handleAddImageUrl}
                className="px-3 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            {mediaList.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                {mediaList.map((url, i) => (
                  <div key={i} className="relative w-20 h-14 rounded-lg overflow-hidden border shrink-0">
                    <img src={url} alt={`Media ${i}`} className="w-full h-full object-cover" />
                    <button
                      type="button" onClick={() => handleRemoveImage(i)}
                      className="absolute top-1 right-1 p-0.5 bg-rose-600 text-white rounded-full"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Contact number */}
          <div className="rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5">
            <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <Phone className="w-3 h-3" /> Your Phone Number
            </label>
            <input
              type="tel" value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Owner"
              className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none mt-0.5"
            />
          </div>

          {/* Everything else stays out of the way until needed */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <span>More details <span className="text-slate-400 font-medium">(optional)</span></span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showMore ? 'rotate-180' : ''}`} />
            </button>

            {showMore && (
              <div className="px-4 pb-4 space-y-4 border-t border-slate-100 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Property Title</label>
                  <input
                    type="text" value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Leave blank to auto-generate"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Description</label>
                  <textarea
                    rows={3} value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Leave blank to auto-generate"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">City</label>
                    <input
                      type="text" value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  {showBhk && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Bathrooms</label>
                      <input
                        type="number" value={bathrooms}
                        onChange={(e) => setBathrooms(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}
                </div>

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

                {showFurnishing && (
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

                <div>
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
                    <input
                      type="text" value={amenitiesInput}
                      onChange={(e) => setAmenitiesInput(e.target.value)}
                      placeholder="Or type extra amenities, comma separated"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="space-y-2.5 pb-1">
            <button
              type="submit"
              disabled={loading || uploadingImage}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-2xl text-sm font-black shadow-lg shadow-indigo-200 transition cursor-pointer active:scale-[0.99] disabled:opacity-50"
            >
              {loading
                ? (isEditing ? 'Saving...' : 'Posting...')
                : (isEditing ? 'Save Changes' : 'Post Property Now')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 bg-white border border-slate-200 text-slate-600 rounded-2xl text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
