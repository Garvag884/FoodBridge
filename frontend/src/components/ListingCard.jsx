import { CATEGORIES, FOOD_KINDS, dateTime, timeLeft } from '../constants.js';

const STATUS = {
  AVAILABLE: 'bg-emerald-100 text-emerald-800', RESERVED: 'bg-amber-100 text-amber-900',
  COMPLETED: 'bg-stone-200 text-stone-700', EXPIRED: 'bg-red-100 text-red-800',
};

export default function ListingCard({ listing: l, showStatus, children }) {
  const category = CATEGORIES[l.category];
  const hoursLeft = (Date.parse(l.expiresAt) - Date.now()) / 3_600_000;
  const freshness = hoursLeft <= 0 ? 'Expired' : hoursLeft <= 24 ? `Use soon · ${timeLeft(l.expiresAt)}` : null;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className={`h-1.5 ${category.bar}`} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`chip ${category.chip}`}>{category.label}</span>
          <span className="chip bg-stone-100 text-stone-600">{FOOD_KINDS[l.foodKind]}</span>
          <span className={`chip ${l.isVeg ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>{l.isVeg ? 'Veg' : 'Non-veg'}</span>
          {showStatus && <span className={`chip ml-auto ${STATUS[l.status]}`}>{l.status}</span>}
          {freshness && <span className={`chip ${hoursLeft <= 0 ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-900'}`} role={hoursLeft <= 24 ? 'status' : undefined}>{freshness}</span>}
        </div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-bold leading-snug">{l.title}</h3>
          <div className="text-right">
            <div className="text-lg font-extrabold">{l.mode === 'DONATE' ? 'Free' : `₹${l.price}`}</div>
            <div className="text-xs text-stone-500">{l.mode === 'DONATE' ? 'donation' : `per ${l.unit.replace(/s$/, '')}`}</div>
          </div>
        </div>
        <p className="text-sm text-stone-600">{l.description}</p>
        <p className="text-sm">
          <strong>{l.quantityAvailable}</strong> of {l.quantityTotal} {l.unit} left
          {l.allergens && <span className="text-stone-500"> · Contains: {l.allergens}</span>}
        </p>
        <p className="text-xs text-stone-500">
          {l.providerName}{l.providerVerified && ' ✓'} · {l.area}{!showStatus && l.distanceKm !== null && ` · ${l.distanceKm} km`}
          <br />Made {dateTime(l.preparedAt)} · Best before {dateTime(l.expiresAt)} ({timeLeft(l.expiresAt)})
        </p>
        <div className="mt-auto flex gap-2 pt-2">{children}</div>
      </div>
    </article>
  );
}
