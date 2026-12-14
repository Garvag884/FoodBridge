import { useState } from 'react';
import { api } from '../api/client.js';
import { dateTime, directionsUrl } from '../constants.js';
import Notice from './Notice.jsx';

const STATUS = {
  RESERVED: ['Awaiting pickup', 'bg-amber-100 text-amber-900'], COMPLETED: ['Picked up', 'bg-emerald-100 text-emerald-800'],
  CANCELLED: ['Cancelled', 'bg-stone-200 text-stone-600'], EXPIRED: ['Missed (expired)', 'bg-red-100 text-red-800'],
};

function OrderRow({ order: o, role, onChange }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const isSeller = role === 'PROVIDER';
  const act = async (action, body) => {
    setError('');
    try {
      await api(`/orders/${o.id}/${action}`, { method: 'POST', body });
      onChange();
    } catch (e) { setError(e.message); }
  };
  const [label, chip] = STATUS[o.status];
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong>{o.title}</strong>
        <span className={`chip ${chip}`}>{label}</span>
        <span className="ml-auto text-sm font-semibold">{o.type === 'BUY' ? `₹${o.amount}` : 'Free claim'}</span>
      </div>
      <p className="text-sm text-stone-600">
        {o.quantity} {o.unit} · {isSeller ? `${o.buyerName} · ${o.buyerPhone}` : `${o.sellerName} · ${o.sellerPhone}`} · ordered {dateTime(o.createdAt)}
      </p>
      {o.status === 'RESERVED' && (
        <div className="flex flex-wrap items-center gap-2">
          {isSeller ? (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act('complete', { pickupCode: code }); }}>
              <input className="input w-40" inputMode="numeric" maxLength={6} placeholder="6-digit code"
                aria-label="Pickup code" value={code} onChange={(e) => setCode(e.target.value)} />
              <button className="btn-primary" disabled={code.length !== 6}>Confirm pickup</button>
            </form>
          ) : (
            <p className="text-sm">
              Code <strong className="text-lg tracking-widest text-emerald-800">{o.pickupCode}</strong> · {o.pickupAddress} · before {dateTime(o.pickupBy)}
            </p>
          )}
          {!isSeller && (
            <a className="btn-ghost" href={directionsUrl(o)} target="_blank" rel="noreferrer">Directions ↗</a>
          )}
          <button className="btn-ghost ml-auto" onClick={() => window.confirm('Cancel this order?') && act('cancel')}>Cancel order</button>
        </div>
      )}
      <Notice error={error} />
    </li>
  );
}

export default function OrderList({ orders, role, onChange }) {
  if (!orders.length) {
    return <p className="card text-center text-stone-500">No {role === 'PROVIDER' ? 'pickups' : 'orders'} yet.</p>;
  }
  return <ul className="space-y-3">{orders.map((o) => <OrderRow key={o.id} order={o} role={role} onChange={onChange} />)}</ul>;
}
