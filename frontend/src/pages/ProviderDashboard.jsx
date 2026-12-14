import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ImpactTracker from '../components/ImpactTracker.jsx';
import ListingCard from '../components/ListingCard.jsx';
import ListingForm from '../components/ListingForm.jsx';
import Notice from '../components/Notice.jsx';
import OrderList from '../components/OrderList.jsx';
import { useData } from './useData.js';

/** A listing with pending orders counts as "claimed", even if some stock is still open. */
const TABS = {
  active: ['Active', (l) => l.status === 'AVAILABLE'],
  claimed: ['Claimed', (l, pending) => pending.has(l.id)],
  completed: ['Completed', (l) => l.status === 'COMPLETED'],
  expired: ['Expired', (l) => l.status === 'EXPIRED'],
};

export default function ProviderDashboard() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const listings = useData('/listings/mine', 'listings');
  const orders = useData('/orders/incoming', 'orders');
  const [filter, setFilter] = useState('active');
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState({});

  const refresh = () => { listings.reload(); orders.reload(); };
  const pending = new Set((orders.items ?? []).filter((o) => o.status === 'RESERVED').map((o) => o.listingId));

  async function remove(listing) {
    if (!window.confirm(`Remove "${listing.title}"?`)) return;
    try {
      const { result } = await api(`/listings/${listing.id}`, { method: 'DELETE' });
      setMessage({ success: `Listing ${result}.` });
      refresh();
    } catch (e) { setMessage({ error: e.message }); }
  }

  if (tab === 'new' || editing) {
    const close = () => { setEditing(null); refresh(); navigate('/provider'); };
    return <ListingForm key={editing?.id ?? 'new'} listing={editing} onSaved={() => { setFilter('active'); close(); }} onCancel={close} />;
  }

  const shown = (listings.items ?? []).filter((l) => TABS[filter][1](l, pending));
  return (
    <>
      <ImpactTracker role="PROVIDER" refreshKey={`${listings.version}-${orders.version}`} />
      <Notice error={listings.error || orders.error || message.error} success={message.success} />
      {tab === 'pickups' ? (
        <>
          <h2 className="text-xl font-bold">Pickups</h2>
          <p className="text-sm text-stone-600">Ask the collector for their 6-digit code to confirm a handover.</p>
          <OrderList orders={orders.items ?? []} role="PROVIDER" onChange={refresh} />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(TABS).map(([key, [label, match]]) => (
              <button key={key} onClick={() => setFilter(key)} className={filter === key ? 'btn-primary' : 'btn-ghost'}>
                {label} ({(listings.items ?? []).filter((l) => match(l, pending)).length})
              </button>
            ))}
            <button className="btn-primary ml-auto" onClick={() => navigate('/provider/new')}>+ Post food</button>
          </div>
          {listings.items && !shown.length && <p className="card text-center text-stone-500">No {TABS[filter][0].toLowerCase()} listings.</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((l) => (
              <ListingCard key={l.id} listing={l} showStatus>
                {(l.status === 'AVAILABLE' || l.status === 'RESERVED') && (
                  <button className="btn-ghost" onClick={() => setEditing(l)}>Edit</button>
                )}
                <button className="btn-ghost" onClick={() => remove(l)}>Remove</button>
              </ListingCard>
            ))}
          </div>
        </>
      )}
    </>
  );
}
