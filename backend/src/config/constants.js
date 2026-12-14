export const ROLES = { PROVIDER: 'PROVIDER', COMMUNITY: 'COMMUNITY' };

/** Allowed account subtypes per role. */
export const SUBTYPES = {
  PROVIDER: ['RESTAURANT', 'HOSTEL', 'HOUSEHOLD'],
  COMMUNITY: ['NGO', 'SHELTER', 'COMMUNITY_KITCHEN', 'STUDENT_GROUP', 'INDIVIDUAL'],
};

export const CATEGORIES = ['FRESH_SURPLUS', 'OLD_BATCH', 'OTHER'];
export const FOOD_KINDS = ['COOKED', 'BAKERY', 'PACKAGED', 'RAW', 'STAPLES'];
export const MODES = ['SELL', 'DONATE'];
export const UNITS = ['servings', 'kg', 'packs', 'pieces'];
export const LISTING_STATUS = ['AVAILABLE', 'RESERVED', 'COMPLETED', 'EXPIRED'];
export const ORDER_STATUS = ['RESERVED', 'COMPLETED', 'CANCELLED', 'EXPIRED'];
