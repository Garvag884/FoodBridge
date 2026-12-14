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

function WeeklyImpactChart({ weeks }) {
  const maxFood = Math.max(0, ...weeks.map((week) => week.foodSavedKg));
  const maxCo2 = Math.max(0, ...weeks.map((week) => week.co2AvoidedKg));
  const totalFood = weeks.reduce((sum, week) => sum + week.foodSavedKg, 0);
  const totalCo2 = weeks.reduce((sum, week) => sum + week.co2AvoidedKg, 0);
  const label = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <div className="mt-5 border-t border-emerald-700 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-semibold">Weekly impact</h3>
          <p className="text-xs text-emerald-100">Last 8 weeks · {totalFood.toFixed(1)} kg food saved · {totalCo2.toFixed(1)} kg CO₂ estimated avoided</p>
        </div>
        <div className="flex gap-4 text-xs" aria-hidden="true">
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-300" />Food saved</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" />CO₂ avoided</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8" role="img" aria-label={`Weekly completed pickup impact. ${weeks.map((w) => `Week of ${label(w.weekStart)}: ${w.foodSavedKg} kilograms of food saved and ${w.co2AvoidedKg} kilograms of CO₂ estimated avoided`).join('. ')}.`}>
        {weeks.map((week) => (
          <div key={week.weekStart} className="min-w-0 text-center">
            <div className="flex h-24 items-end justify-center gap-1" aria-hidden="true">
              <div className="w-3 rounded-t bg-emerald-300" style={{ height: `${maxFood ? Math.max(week.foodSavedKg ? 5 : 0, week.foodSavedKg / maxFood * 100) : 0}%` }} />
              <div className="w-3 rounded-t bg-amber-300" style={{ height: `${maxCo2 ? Math.max(week.co2AvoidedKg ? 5 : 0, week.co2AvoidedKg / maxCo2 * 100) : 0}%` }} />
            </div>
            <div className="mt-1 truncate text-[11px] text-emerald-100">{label(week.weekStart)}</div>
            <div className="mt-1 text-[10px] leading-tight text-emerald-100">{week.foodSavedKg} kg<br />{week.co2AvoidedKg} kg CO₂</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-emerald-200">CO₂ estimate uses 2.5 kg CO₂e per kg of food saved; actual impact varies by food type and supply chain.</p>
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
      <WeeklyImpactChart weeks={me.weekly ?? []} />
    </section>
  );
}
