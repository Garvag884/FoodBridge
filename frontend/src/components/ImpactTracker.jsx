import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

function Stat({ label, value, note }) {
  return (
    <div>
      <div className="text-sm text-emerald-100">{label}</div>
      <div className="text-3xl font-extrabold tabular-nums">{value}</div>
      <div className="text-xs text-emerald-200">{note}</div>
    </div>
  );
}

/** `refreshKey` changes whenever the parent does something that moves the numbers. */
export default function ImpactTracker({ role, refreshKey }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([api('/impact/me'), api('/impact/platform')])
      .then(([me, platform]) => setData({ me: me.impact, platform: platform.impact }))
      .catch(() => {});
  }, [refreshKey]);

  if (!data) return null;
  const { me, platform } = data;
  return (
    <section aria-label="Impact tracker" className="rounded-2xl bg-emerald-900 p-5 text-white">
      <h2 className="mb-3 font-semibold">Your impact</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Food recovered" value={`${me.recoveredKg} kg`} note={`${me.recoveredMeals} meals claimed or bought`} />
        <Stat label="Food redistributed" value={`${me.redistributedKg} kg`} note={`${me.redistributedMeals} meals handed over`} />
        <Stat label="Pickups completed" value={me.completedPickups} note={`${me.activeMatches} pending`} />
        {role === 'PROVIDER'
          ? <Stat label="Food listed" value={`${me.listedKg} kg`} note={`${me.openListings} listings open`} />
          : <Stat label="Spent on surplus" value={`₹${me.amountRupees}`} note="on completed pickups" />}
      </div>
      <p className="mt-4 border-t border-emerald-700 pt-3 text-sm text-emerald-100">
        Whole platform: {platform.listedKg} kg listed · {platform.recoveredKg} kg recovered · {platform.redistributedKg} kg
        redistributed · {platform.completedPickups} pickups · {platform.activeMatches} active matches
      </p>
    </section>
  );
}
