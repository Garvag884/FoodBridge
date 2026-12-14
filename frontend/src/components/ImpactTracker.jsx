import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

function Stat({ label, value, note }) {
  return <div><div className="text-sm text-emerald-100">{label}</div><div className="text-3xl font-extrabold tabular-nums">{value}</div><div className="text-xs text-emerald-200">{note}</div></div>;
}

const dateLabel = (date, period) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined,
  period === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });

function ImpactChart({ series, period, setPeriod, from, setFrom, to, setTo }) {
  const maxFood = Math.max(0, ...series.map((point) => point.foodSavedKg));
  const maxCo2 = Math.max(0, ...series.map((point) => point.co2AvoidedKg));
  const totalFood = series.reduce((sum, point) => sum + point.foodSavedKg, 0);
  const totalCo2 = series.reduce((sum, point) => sum + point.co2AvoidedKg, 0);

  function exportCsv() {
    const lines = [['Period starting', 'Food saved (kg)', 'Estimated CO2e avoided (kg)'],
      ...series.map((point) => [point.bucketStart, point.foodSavedKg, point.co2AvoidedKg])];
    const blob = new Blob([lines.map((line) => line.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `foodbridge-impact-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-5 border-t border-emerald-700 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold">Food saved and estimated CO₂e avoided</h3>
          <p className="text-xs text-emerald-100">Selected range: {totalFood.toFixed(1)} kg food · {totalCo2.toFixed(1)} kg CO₂e</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-emerald-100">Group by
            <select className="ml-1 rounded-md border border-emerald-600 bg-emerald-950 px-2 py-1 text-white" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="week">Week</option><option value="month">Month</option>
            </select>
          </label>
          <label className="text-xs text-emerald-100">From <input aria-label="Impact start date" type="date" className="ml-1 rounded-md border border-emerald-600 bg-emerald-950 px-2 py-1 text-white" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs text-emerald-100">To <input aria-label="Impact end date" type="date" className="ml-1 rounded-md border border-emerald-600 bg-emerald-950 px-2 py-1 text-white" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className="rounded-lg border border-emerald-500 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-800" onClick={exportCsv}>Export CSV</button>
        </div>
      </div>
      <div className="mt-3 flex gap-4 text-xs" aria-hidden="true">
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-300" />Food saved</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-300" />CO₂e avoided</span>
      </div>
      {!series.length ? <p className="py-6 text-center text-sm text-emerald-100">No completed pickups in this date range.</p> : (
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8" role="img" aria-label={`${period === 'week' ? 'Weekly' : 'Monthly'} completed pickup impact. ${series.map((point) => `${dateLabel(point.bucketStart, period)}: ${point.foodSavedKg} kilograms food saved and ${point.co2AvoidedKg} kilograms CO₂e estimated avoided`).join('. ')}.`}>
          {series.map((point) => <div key={point.bucketStart} className="min-w-0 text-center" title={`${dateLabel(point.bucketStart, period)}: ${point.foodSavedKg} kg food; ${point.co2AvoidedKg} kg CO₂e`}>
            <div className="flex h-24 items-end justify-center gap-1" aria-hidden="true">
              <div className="w-3 rounded-t bg-emerald-300" style={{ height: `${maxFood ? Math.max(point.foodSavedKg ? 5 : 0, point.foodSavedKg / maxFood * 100) : 0}%` }} />
              <div className="w-3 rounded-t bg-amber-300" style={{ height: `${maxCo2 ? Math.max(point.co2AvoidedKg ? 5 : 0, point.co2AvoidedKg / maxCo2 * 100) : 0}%` }} />
            </div>
            <div className="mt-1 truncate text-[11px] text-emerald-100">{dateLabel(point.bucketStart, period)}</div>
            <div className="mt-1 text-[10px] leading-tight text-emerald-100">{point.foodSavedKg} kg<br />{point.co2AvoidedKg} kg CO₂e</div>
          </div>)}
        </div>
      )}
      <p className="mt-3 text-[11px] text-emerald-200">CO₂e is an estimate using EPA WARM v16’s U.S. weighted food source-reduction factor (3.66 MTCO₂e/short ton, converted to 4.03 kg/kg). It assumes each kg rescued substitutes for newly produced food; actual outcomes vary. <a className="underline" href="https://www.epa.gov/system/files/documents/2023-12/warm_organic_materials_v16_dec.pdf" target="_blank" rel="noreferrer">EPA methodology (Exhibit 1-16)</a>.</p>
    </div>
  );
}

function MonthlyGoal({ goal, setGoal }) {
  const [target, setTarget] = useState(goal?.targetKg ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setTarget(goal?.targetKg ?? ''), [goal?.targetKg]);
  async function submit(e) {
    e.preventDefault(); setSaving(true); setError('');
    try { const result = await api('/impact/goal', { method: 'PUT', body: { targetKg: Number(target) } }); setGoal(result.goal); }
    catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  return <div className="mt-5 border-t border-emerald-700 pt-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Monthly food recovery goal</h3><p className="text-xs text-emerald-100">{goal?.foodSavedKg ?? 0} kg of {goal?.targetKg ?? '—'} kg this month</p></div>
      <form onSubmit={submit} className="flex items-center gap-2">
        <label htmlFor="monthly-goal" className="text-xs text-emerald-100">Target (kg)</label>
        <input id="monthly-goal" className="w-24 rounded-md border border-emerald-600 bg-emerald-950 px-2 py-1 text-sm text-white" type="number" min="0.1" step="0.1" required value={target} onChange={(e) => setTarget(e.target.value)} />
        <button className="rounded-lg border border-emerald-500 px-3 py-1.5 text-xs font-semibold hover:bg-emerald-800" disabled={saving}>{saving ? 'Saving…' : 'Set goal'}</button>
      </form>
    </div>
    {goal?.targetKg && <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-950" role="progressbar" aria-label="Monthly food recovery goal progress" aria-valuenow={goal.progressPercent} aria-valuemin="0" aria-valuemax="100"><div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${goal.progressPercent}%` }} /></div>}
    {error && <p className="mt-2 text-xs text-red-200" role="alert">{error}</p>}
  </div>;
}

export default function ImpactTracker({ role, refreshKey }) {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState('week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [goal, setGoal] = useState(null);

  useEffect(() => {
    const query = new URLSearchParams({ period });
    if (from) query.set('from', from);
    if (to) query.set('to', to);
    Promise.all([api(`/impact/me?${query}`), api('/impact/platform'), api('/impact/goal')])
      .then(([me, platform, goalResult]) => { setData({ me: me.impact, platform: platform.impact }); setGoal(goalResult.goal); })
      .catch(() => {});
  }, [refreshKey, period, from, to]);

  if (!data) return null;
  const { me, platform } = data;
  return <section aria-label="Impact tracker" className="rounded-2xl bg-emerald-900 p-5 text-white">
    <h2 className="mb-3 font-semibold">Your impact</h2>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Food recovered" value={`${me.recoveredKg} kg`} note={`${me.recoveredMeals} meals claimed or bought`} />
      <Stat label="Food redistributed" value={`${me.redistributedKg} kg`} note={`${me.redistributedMeals} meals handed over`} />
      <Stat label="Pickups completed" value={me.completedPickups} note={`${me.activeMatches} pending`} />
      {role === 'PROVIDER' ? <Stat label="Food listed" value={`${me.listedKg} kg`} note={`${me.openListings} listings open`} /> : <Stat label="Spent on surplus" value={`₹${me.amountRupees}`} note="on completed pickups" />}
    </div>
    <p className="mt-4 border-t border-emerald-700 pt-3 text-sm text-emerald-100">Whole platform: {platform.listedKg} kg listed · {platform.recoveredKg} kg recovered · {platform.redistributedKg} kg redistributed · {platform.completedPickups} pickups · {platform.activeMatches} active matches</p>
    <ImpactChart series={me.series ?? []} period={period} setPeriod={setPeriod} from={from} setFrom={setFrom} to={to} setTo={setTo} />
    <MonthlyGoal goal={goal} setGoal={setGoal} />
  </section>;
}
