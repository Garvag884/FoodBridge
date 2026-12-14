import { db } from '../../db/database.js';
import { distanceKm } from '../../utils/geo.js';
import { findById as findListing } from '../listings/listings.repository.js';
import { toDto } from '../listings/listings.service.js';
import { withMatches } from '../matching/matching.service.js';
import { sendEmail, sendWhatsApp } from './channels.js';

const configured = () =>
  process.env.NOTIFICATIONS !== 'off' && Boolean(process.env.SMTP_HOST || process.env.TWILIO_ACCOUNT_SID);

async function deliver(user, message) {
  const results = await Promise.allSettled([
    sendEmail({ to: user.email, ...message }),
    sendWhatsApp({ to: user.phone, ...message }),
  ]);
  for (const r of results) if (r.status === 'rejected') console.error('Alert failed:', r.reason.message);
}

/**
 * Alerts the best-matched nearby community accounts about food close to expiry.
 * Each listing is alerted once. Settings: ALERT_HOURS (3), ALERT_RADIUS_KM (10), ALERT_MAX_RECIPIENTS (5).
 * `send` can be replaced in tests.
 */
export async function sendExpiryAlerts(send) {
  if (!send && !configured()) return 0;
  const hours = Number(process.env.ALERT_HOURS) || 3;
  const radius = Number(process.env.ALERT_RADIUS_KM) || 10;
  const limit = Number(process.env.ALERT_MAX_RECIPIENTS) || 5;
  const now = new Date();
  const due = await db.prepare(`
    SELECT l.id FROM listings l LEFT JOIN expiry_alerts a ON a.listing_id = l.id
    WHERE l.status = 'AVAILABLE' AND l.expires_at > ? AND l.expires_at <= ? AND a.listing_id IS NULL`)
    .all(now.toISOString(), new Date(now.getTime() + hours * 3600_000).toISOString());
  if (!due.length) return 0;
  const community = await db.prepare("SELECT * FROM users WHERE role = 'COMMUNITY'").all();
  let sent = 0;

  for (const { id } of due) {
    // Claim the listing first, so two requests cannot both send its alert.
    const claimed = await db.prepare(
      'INSERT INTO expiry_alerts (listing_id, sent_at) VALUES (?, ?) ON CONFLICT(listing_id) DO NOTHING')
      .run(id, now.toISOString());
    if (claimed.changes !== 1) continue;

    const row = await findListing(id);
    const nearby = community.filter((u) => (distanceKm(u, row) ?? Infinity) <= radius);
    const ranked = await Promise.all(nearby.map(async (user) =>
      ({ user, item: (await withMatches([toDto(row, user)], user))[0] })));
    ranked.sort((a, b) => b.item.match.score - a.item.match.score);

    for (const { user, item } of ranked.slice(0, limit)) {
      const until = new Date(item.expiresAt).toLocaleTimeString('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' });
      await (send ?? deliver)(user, {
        subject: `Expiring soon: ${item.title}`,
        text: [
          `${item.quantityAvailable} ${item.unit} from ${item.providerName}, ${item.distanceKm} km away.`,
          `${item.mode === 'DONATE' ? 'Free' : `₹${item.price} per unit`}. Best before ${until}.`,
          `${process.env.APP_URL || 'http://localhost:5173'}/community`,
        ].join('\n'),
      });
      sent += 1;
    }
  }
  return sent;
}
