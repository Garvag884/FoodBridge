export default function VerifiedBadge({ verified }) {
  return verified
    ? <span className="chip bg-emerald-100 text-emerald-800">✓ Verified</span>
    : <span className="chip bg-stone-100 text-stone-500">Unverified</span>;
}
