import { useState } from 'react';
import { api } from '../api/client.js';
import { CATEGORIES, FOOD_KINDS, UNITS } from '../constants.js';
import Notice from './Notice.jsx';

/** <input type="datetime-local"> wants local time without a zone. */
const local = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const blank = () => ({
  title: '', description: '', category: 'FRESH_SURPLUS', foodKind: 'COOKED', isVeg: true, allergens: '',
  mode: 'DONATE', price: '', unit: 'servings', quantity: '', kgPerUnit: 0.4, mealsPerUnit: 1,
  preparedAt: local(new Date()), expiresAt: local(new Date(Date.now() + 6 * 3600_000)), safetyConfirmed: false,
});

const fromListing = (l) => ({
  ...l, quantity: l.quantityTotal, price: l.price || '', safetyConfirmed: false,
  preparedAt: local(new Date(l.preparedAt)), expiresAt: local(new Date(l.expiresAt)),
});

export default function ListingForm({ listing, onSaved, onCancel }) {
  const [form, setForm] = useState(() => (listing ? fromListing(listing) : blank()));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...form, preparedAt: new Date(form.preparedAt).toISOString(), expiresAt: new Date(form.expiresAt).toISOString() };
      await api(listing ? `/listings/${listing.id}` : '/listings', { method: listing ? 'PUT' : 'POST', body });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  const field = (label, input) => <label className="block text-sm font-medium">{label}<div className="mt-1">{input}</div></label>;

  return (
    <form onSubmit={submit} className="card space-y-5">
      <h2 className="text-xl font-bold">{listing ? 'Edit listing' : 'Post surplus food'}</h2>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Category</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(CATEGORIES).map(([key, c]) => (
            <label key={key} className={`cursor-pointer rounded-xl border-2 p-3 ${form.category === key ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200'}`}>
              <input type="radio" name="category" className="sr-only" checked={form.category === key} onChange={() => setForm({ ...form, category: key })} />
              <span className={`chip ${c.chip}`}>{c.label}</span>
              <span className="mt-1 block text-xs text-stone-600">{c.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">How are you offering it?</legend>
        <div className="flex flex-wrap items-center gap-3">
          {[['DONATE', 'Free / Donation (₹0)'], ['SELL', 'Sell at a price']].map(([key, label]) => (
            <button type="button" key={key} aria-pressed={form.mode === key} onClick={() => setForm({ ...form, mode: key })}
              className={form.mode === key ? 'btn-primary' : 'btn-ghost'}>{label}</button>
          ))}
          {form.mode === 'SELL' && (
            <input className="input w-48" type="number" min="1" step="1" required placeholder="₹ price per unit" aria-label="Price per unit" {...bind('price')} />
          )}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {field('Title', <input className="input" required maxLength={80} placeholder="e.g. Veg pulao from lunch" {...bind('title')} />)}
        {field('Food type', (
          <select className="input" {...bind('foodKind')}>{Object.entries(FOOD_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        ))}
        {field('Quantity', <input className="input" type="number" min="1" step="1" required {...bind('quantity')} />)}
        {field('Unit', <select className="input" {...bind('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>)}
        {field('Weight per unit (kg)', <input className="input" type="number" min="0.01" step="0.01" required {...bind('kgPerUnit')} />)}
        {field('Meals per unit', <input className="input" type="number" min="0" step="0.5" required {...bind('mealsPerUnit')} />)}
        {field('Prepared / packed at', <input className="input" type="datetime-local" required {...bind('preparedAt')} />)}
        {field('Best before', <input className="input" type="datetime-local" required {...bind('expiresAt')} />)}
        {field('Allergens (optional)', <input className="input" placeholder="Dairy, nuts, wheat…" {...bind('allergens')} />)}
        {field('Description (optional)', <input className="input" maxLength={500} placeholder="Storage, packaging, containers…" {...bind('description')} />)}
      </div>

      <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} /> Vegetarian
      </label>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" required checked={form.safetyConfirmed} onChange={(e) => setForm({ ...form, safetyConfirmed: e.target.checked })} />
        I confirm this food has been stored properly and is safe to eat until the best-before time.
      </label>

      <Notice error={error} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{listing ? 'Save changes' : 'Publish listing'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
