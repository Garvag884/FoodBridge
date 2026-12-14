export default function Notice({ error, success }) {
  if (!error && !success) return null;
  return (
    <p role={error ? 'alert' : 'status'}
      className={`rounded-lg px-3 py-2 text-sm ${error ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'}`}>
      {error || success}
    </p>
  );
}
