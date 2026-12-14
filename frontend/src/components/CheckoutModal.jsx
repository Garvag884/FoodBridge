import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { dateTime, directionsUrl } from '../constants.js';
import Notice from './Notice.jsx';

/** Quantity selection and confirmation for both Buy and Claim. */
export default function CheckoutModal({ listing: l, onClose, onDone }) {
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const dialog = useRef(null);
  const buying = l.mode === 'SELL';
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= l.quantityAvailable;

  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  async function confirm(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('/orders', {
        method: 'POST',
        body: { listingId: l.id, quantity, action: buying ? 'BUY' : 'CLAIM', expectedUnitPrice: l.price },
      });
      setOrder(data.order);
      onDone();
    } catch (e) {
      setError(e.message);
      onDone(); // refresh: stock or price has probably changed
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} className="m-auto w-[min(26rem,92vw)] rounded-2xl p-6 backdrop:bg-stone-900/60">
      {order ? (
        <div className="space-y-3 text-center">
          <h2 className="text-xl font-bold">{buying ? 'Order reserved' : 'Claim reserved'}</h2>
          <p className="text-sm text-stone-600">Show this code when you collect:</p>
          <p className="text-4xl font-extrabold tracking-[0.3em] text-emerald-800">{order.pickupCode}</p>
          <p className="text-sm">
            {order.quantity} {order.unit} · {buying ? `pay ₹${order.amount} at pickup` : 'free'}<br />
            {order.pickupAddress}<br />{order.sellerName} · {order.sellerPhone}<br />Collect before {dateTime(order.pickupBy)}
          </p>
          <a className="btn-ghost w-full" href={directionsUrl(order)} target="_blank" rel="noreferrer">Get directions ↗</a>
          <button className="btn-primary w-full" onClick={onClose}>Done</button>
        </div>
      ) : (
        <form onSubmit={confirm} className="space-y-4">
          <h2 className="text-xl font-bold">{buying ? 'Buy' : 'Claim'}: {l.title}</h2>
          <label className="block text-sm font-medium">
            Quantity ({l.unit}, up to {l.quantityAvailable})
            <input className="input mt-1" type="number" min="1" max={l.quantityAvailable} autoFocus
              value={quantity || ''} onChange={(e) => setQuantity(Number(e.target.value))} />
          </label>
          <div className="flex justify-between border-y border-stone-200 py-3 text-sm">
            <span>About {Math.round((valid ? quantity : 0) * l.kgPerUnit * 10) / 10} kg of food</span>
            <strong>Total: {buying ? `₹${(valid ? quantity : 0) * l.price}` : 'Free'}</strong>
          </div>
          {l.category === 'OLD_BATCH' && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              This is an earlier batch. Check it on collection and eat it before the best-before time.
            </p>
          )}
          {buying && <p className="text-xs text-stone-500">Demo checkout: no online payment, pay the provider at pickup.</p>}
          <Notice error={error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Back</button>
            <button className="btn-primary" disabled={!valid || busy}>{busy ? 'Confirming…' : buying ? 'Confirm purchase' : 'Confirm claim'}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
