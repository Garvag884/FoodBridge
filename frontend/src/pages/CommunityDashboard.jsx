import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import CheckoutModal from '../components/CheckoutModal.jsx';
import ImpactTracker from '../components/ImpactTracker.jsx';
import ListingCard from '../components/ListingCard.jsx';
import MapView from '../components/MapView.jsx';
import Notice from '../components/Notice.jsx';
import OrderList from '../components/OrderList.jsx';
import { CATEGORIES, FOOD_KINDS } from '../constants.js';
import { useData } from './useData.js';

const EMPTY = { q: '', category: '', foodKind: '', mode: '', maxPrice: '', veg: false, sort: 'match' };

export default function CommunityDashboard() {
  const { tab } = useParams();
  const [filters, setFilters] = useState(EMPTY);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('list');
  const { user } = useAuth();
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const listings = useData(`/listings?${query}`, 'listings');
  const orders = useData('/orders/mine', 'orders');
  const set = (patch) => setFilters({ ...filters, ...patch });
  const refresh = () => { listings.reload(); orders.reload(); };
  const sections = Object.entries(CATEGORIES)
    .filter(([key]) => !filters.category || filters.category === key)
    .map(([key, meta]) => [key, meta, (listings.items ?? []).filter((l) => l.category === key)]);

  const picks = [...(listings.items ?? [])].sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0)).slice(0, 3);

  return (
    <>
      <ImpactTracker role="COMMUNITY" refreshKey={`${listings.version}-${orders.version}`} />
      <Notice error={listings.error || orders.error} />

      {tab === 'pickups' ? (
        <>
          <h2 className="text-xl font-bold">My pickups</h2>
          <OrderList orders={orders.items ?? []} role="COMMUNITY" onChange={refresh} />
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            {[['', 'All food'], ...Object.entries(CATEGORIES).map(([k, c]) => [k, c.label])].map(([key, label]) => (
              <button key={key} onClick={() => set({ category: key })} className={filters.category === key ? 'btn-primary' : 'btn-ghost'}>{label}</button>
            ))}
          </div>
          <div className="card grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <input className="input lg:col-span-2" placeholder="Search food or provider" aria-label="Search" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
            <select className="input" aria-label="Food type" value={filters.foodKind} onChange={(e) => set({ foodKind: e.target.value })}>
              <option value="">Any food type</option>
              {Object.entries(FOOD_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select className="input" aria-label="Free or paid" value={filters.mode} onChange={(e) => set({ mode: e.target.value })}>
              <option value="">Free and paid</option>
              <option value="DONATE">Free (claim)</option>
              <option value="SELL">Paid (buy)</option>
            </select>
            <input className="input" type="number" min="0" placeholder="Max ₹ per unit" aria-label="Maximum price" value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} />
            <select className="input" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
              <option value="match">Best match</option>
              <option value="distance">Nearest first</option>
              <option value="expiry">Expiring soonest</option>
              <option value="price">Lowest price</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.veg} onChange={(e) => set({ veg: e.target.checked })} /> Veg only</label>
          </div>

          <div className="flex gap-2" role="group" aria-label="View">
            {[['list', 'List'], ['map', 'Map']].map(([key, label]) => (
              <button key={key} aria-pressed={view === key} onClick={() => setView(key)} className={view === key ? 'btn-primary' : 'btn-ghost'}>{label}</button>
            ))}
          </div>
          {view === 'map' && <MapView listings={listings.items ?? []} user={user} onSelect={setSelected} />}

          {!listings.items && !listings.error && <p className="text-stone-500">Loading listings…</p>}
          {view === 'list' && !filters.category && picks.length > 0 && (
            <section aria-label="Recommended for you" className="space-y-3 rounded-2xl bg-emerald-50 p-4">
              <div>
                <h2 className="text-xl font-bold">Recommended for you</h2>
                <p className="text-sm text-stone-600">Ranked by distance, time left and what you have taken before.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {picks.map((l) => (
                  <ListingCard key={l.id} listing={l}>
                    <div className="w-full space-y-2">
                      <p className="text-xs font-semibold text-emerald-800">
                        Match {l.match.score}/100{l.match.reasons.length > 0 && ` · ${l.match.reasons.join(' · ')}`}
                      </p>
                      <button className="btn-primary w-full" onClick={() => setSelected(l)}>{l.mode === 'SELL' ? 'Buy' : 'Claim'}</button>
                    </div>
                  </ListingCard>
                ))}
              </div>
            </section>
          )}

          {view === 'list' && sections.map(([key, meta, items]) => (
            <section key={key} className="space-y-3">
              <div>
                <h2 className="text-xl font-bold">{meta.label} <span className="text-base font-normal text-stone-400">({items.length})</span></h2>
                <p className="text-sm text-stone-600">{meta.hint}</p>
              </div>
              {listings.items && !items.length && <p className="card text-center text-stone-500">Nothing here right now.</p>}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((l) => (
                  <ListingCard key={l.id} listing={l}>
                    <button className="btn-primary w-full" onClick={() => setSelected(l)}>{l.mode === 'SELL' ? 'Buy' : 'Claim'}</button>
                  </ListingCard>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      {selected && <CheckoutModal listing={selected} onClose={() => setSelected(null)} onDone={refresh} />}
    </>
  );
}
