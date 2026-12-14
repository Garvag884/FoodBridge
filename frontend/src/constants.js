export const CATEGORIES = {
  FRESH_SURPLUS: { label: 'Fresh surplus', hint: 'Same-day excess from batches and prep', chip: 'bg-emerald-100 text-emerald-800', bar: 'bg-emerald-600' },
  OLD_BATCH: { label: 'Old / Day-old', hint: 'Earlier batches, still safe to eat before best-before', chip: 'bg-amber-100 text-amber-900', bar: 'bg-amber-500' },
  OTHER: { label: 'Others', hint: 'Packaged goods, raw ingredients, bulk staples and more', chip: 'bg-sky-100 text-sky-900', bar: 'bg-sky-600' },
};
export const FOOD_KINDS = { COOKED: 'Cooked', BAKERY: 'Bakery', PACKAGED: 'Packaged', RAW: 'Raw ingredients', STAPLES: 'Bulk staples' };
export const UNITS = ['servings', 'kg', 'packs', 'pieces'];
export const SUBTYPES = {
  PROVIDER: { RESTAURANT: 'Restaurant', HOSTEL: 'Hostel', HOUSEHOLD: 'Household' },
  COMMUNITY: { NGO: 'NGO', SHELTER: 'Shelter', COMMUNITY_KITCHEN: 'Community kitchen', STUDENT_GROUP: 'Student / local group', INDIVIDUAL: 'Individual' },
};
/** Sample localities with coordinates, used to sort listings by distance. */
export const AREAS = {
  Indiranagar: [12.9719, 77.6412], Koramangala: [12.9352, 77.6245], Jayanagar: [12.925, 77.5938],
  Domlur: [12.961, 77.6387], 'BTM Layout': [12.9166, 77.6101], Whitefield: [12.9698, 77.75],
  Malleshwaram: [13.0031, 77.5643],
};
export const DEMOS = {
  PROVIDER: [['restaurant', 'Restaurant'], ['hostel', 'Hostel'], ['household', 'Household']],
  COMMUNITY: [['ngo', 'NGO'], ['individual', 'Individual']],
};
export const dateTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const timeLeft = (iso) => {
  const mins = Math.round((new Date(iso) - Date.now()) / 60000);
  if (mins <= 0) return 'Expired';
  if (mins < 60) return `${mins} min left`;
  if (mins < 48 * 60) return `${Math.round(mins / 60)} h left`;
  return `${Math.round(mins / 1440)} days left`;
};

/**
 * Google Maps directions for an order. Uses the exact pin if the provider saved
 * one; if the pin is only the area's centre point, the written address is better.
 */
export const directionsUrl = (o) => {
  const centre = AREAS[o.pickupArea];
  const exact = o.pickupLat !== null && !(centre && centre[0] === o.pickupLat && centre[1] === o.pickupLng);
  const written = o.pickupAddress.includes(o.pickupArea) ? o.pickupAddress : `${o.pickupAddress}, ${o.pickupArea}`;
  const destination = exact ? `${o.pickupLat},${o.pickupLng}` : written;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
};
