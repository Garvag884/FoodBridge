import { useState } from 'react';
import Notice from '../components/Notice.jsx';
import { AREAS, DEMOS, SUBTYPES } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';

const ROLE_CARDS = {
  PROVIDER: ['Surplus provider', 'Restaurants, hostels and households with food to spare'],
  COMMUNITY: ['Community in need', 'Kitchens, shelters, NGOs, groups and individuals'],
};

const EMPTY = { orgName: '', contactName: '', email: '', password: '', phone: '', address: '', area: 'Indiranagar' };

export default function AuthPage() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('PROVIDER');
  const [subtype, setSubtype] = useState('RESTAURANT');
  const [form, setForm] = useState(EMPTY);
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ value: form[key], required: true, onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const registering = mode === 'register';

  async function run(path, body) {
    setBusy(true);
    setError('');
    try { await authenticate(path, body); }
    catch (e) { setError(e.message); setBusy(false); }
  }

  function submit(event) {
    event.preventDefault();
    if (!registering) return run('login', { email: form.email, password: form.password });
    const [lat, lng] = coords ?? AREAS[form.area];
    return run('register', { ...form, role, subtype, lat, lng });
  }

  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => setCoords([p.coords.latitude, p.coords.longitude]),
    () => setError('Could not read your location. The area you picked will be used.'),
  );

  const field = (label, input) => <label className="block text-sm font-medium">{label}<div className="mt-1">{input}</div></label>;

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col justify-center bg-emerald-900 px-8 py-10 text-white lg:px-16">
        <p className="font-bold text-emerald-300">FoodBridge</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight">Good food should reach people, not bins.</h1>
        <p className="mt-4 max-w-md text-emerald-100">Restaurants, hostels and households list surplus. Nearby communities claim it free or buy it at a discount. Every kilogram recovered is counted.</p>
        <div className="mt-8 space-y-3">
          <p className="text-sm font-semibold text-emerald-200">Try the demo in one click</p>
          {Object.entries(DEMOS).map(([r, accounts]) => (
            <div key={r} className="flex flex-wrap items-center gap-2">
              <span className="w-40 text-sm">{ROLE_CARDS[r][0]}</span>
              {accounts.map(([key, label]) => (
                <button key={key} disabled={busy} onClick={() => run('demo', { account: key })} className="btn bg-white text-emerald-900 hover:bg-emerald-100">{label}</button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <form onSubmit={submit} className="w-full max-w-lg space-y-4">
          <div className="flex gap-2">
            {[['login', 'Sign in'], ['register', 'Register']].map(([m, label]) => (
              <button type="button" key={m} onClick={() => { setMode(m); setError(''); }} className={mode === m ? 'btn-primary' : 'btn-ghost'}>{label}</button>
            ))}
          </div>

          {registering && (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(ROLE_CARDS).map(([r, [title, hint]]) => (
                  <button type="button" key={r} aria-pressed={role === r} onClick={() => { setRole(r); setSubtype(Object.keys(SUBTYPES[r])[0]); }}
                    className={`cursor-pointer rounded-xl border-2 p-3 text-left ${role === r ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 bg-white'}`}>
                    <span className="block font-bold">{title}</span>
                    <span className="text-xs text-stone-600">{hint}</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {field('Account type', (
                  <select className="input" value={subtype} onChange={(e) => setSubtype(e.target.value)}>
                    {Object.entries(SUBTYPES[role]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                ))}
                {field(role === 'PROVIDER' ? 'Restaurant / hostel / home name' : 'Organisation / kitchen / your name', <input className="input" {...bind('orgName')} />)}
                {field('Contact person', <input className="input" {...bind('contactName')} />)}
                {field('Phone', <input className="input" type="tel" {...bind('phone')} />)}
                {field('Area', <select className="input" {...bind('area')}>{Object.keys(AREAS).map((a) => <option key={a}>{a}</option>)}</select>)}
                {field('Street address', <input className="input" {...bind('address')} />)}
              </div>
              <button type="button" className="btn-ghost" onClick={locate}>{coords ? '✓ Exact location added' : 'Use my exact location (optional)'}</button>
              <p className="text-xs text-stone-500">New accounts show as “Unverified” until the platform verifies them.</p>
            </>
          )}

          {field('Email', <input className="input" type="email" autoComplete="email" {...bind('email')} />)}
          {field('Password', <input className="input" type="password" minLength={registering ? 8 : undefined} autoComplete={registering ? 'new-password' : 'current-password'} {...bind('password')} />)}
          <Notice error={error} />
          <button className="btn-primary w-full" disabled={busy}>{registering ? 'Create account' : 'Sign in'}</button>
        </form>
      </section>
    </div>
  );
}
