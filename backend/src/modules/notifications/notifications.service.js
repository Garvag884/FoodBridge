import { db } from '../../db/database.js';
import { sendEmail, sendWhatsApp } from './channels.js';
import { buildMessages } from './notifications.messages.js';

const load = (orderId) => db.prepare(`
  SELECT o.*, l.title, l.unit, l.expires_at,
         s.org_name AS seller_name, s.email AS seller_email, s.phone AS seller_phone,
         s.address AS seller_address, s.area AS seller_area,
         b.org_name AS buyer_name, b.email AS buyer_email, b.phone AS buyer_phone
  FROM orders o
  JOIN listings l ON l.id = o.listing_id
  JOIN users s ON s.id = o.seller_id
  JOIN users b ON b.id = o.buyer_id
    WHERE o.id = ?`).get(orderId);

/**
 * Sends the messages for an order event. Never throws and is not awaited by the
 * request, so a mail or WhatsApp outage cannot break claiming or pickups.
 */
export async function notify(event, orderId, actorId) {
  if (process.env.NOTIFICATIONS === 'off') return;
  try {
    const order = await load(orderId);
    order.destination = order.seller_address.includes(order.seller_area)
      ? order.seller_address : `${order.seller_address}, ${order.seller_area}`;
    const messages = buildMessages(event, order, { actorId, appUrl: process.env.APP_URL || 'http://localhost:5173' });
    const jobs = messages.flatMap(({ to, subject, text }) => [
      sendEmail({ to: order[`${to}_email`], subject, text }),
      sendWhatsApp({ to: order[`${to}_phone`], subject, text }),
    ]);
    for (const result of await Promise.allSettled(jobs)) {
      if (result.status === 'rejected') console.error('Notification failed:', result.reason.message);
    }
  } catch (error) {
    console.error('Notification failed:', error.message);
  }
}
