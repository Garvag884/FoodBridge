/**
 * Builds the text for each order event. Pure functions, so they are easy to test.
 * `o` is an order row joined with listing, seller and buyer (see notifications.service).
 * The pickup code goes to the buyer only.
 */
const when = (iso) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

export const directionsUrl = (destination) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

export function buildMessages(event, o, { actorId, appUrl }) {
  const what = `${o.quantity} ${o.unit} of ${o.title}`;
  const price = o.type === 'BUY' ? `Pay ₹${o.amount} at pickup.` : 'Free.';
  const seller = (subject, ...lines) => ({ to: 'seller', subject, text: [...lines, `${appUrl}/provider/pickups`].join('\n') });
  const buyer = (subject, ...lines) => ({ to: 'buyer', subject, text: [...lines, `${appUrl}/community/pickups`].join('\n') });

  if (event === 'placed') {
    return [
      seller(`New ${o.type === 'BUY' ? 'order' : 'claim'}: ${o.title}`,
        `${o.buyer_name} has reserved ${what}. ${price}`,
        `Contact: ${o.buyer_phone}`,
        'Ask for their 6-digit code at handover.'),
      buyer(`Reserved: ${o.title}`,
        `You reserved ${what} from ${o.seller_name}. ${price}`,
        `Pickup code: ${o.pickup_code}`,
        `Collect before ${when(o.expires_at)}`,
        `Address: ${o.seller_address} (${o.seller_phone})`,
        `Directions: ${directionsUrl(o.destination)}`),
    ];
  }
  if (event === 'completed') {
    return [
      seller(`Pickup completed: ${o.title}`, `${o.buyer_name} collected ${what}.`),
      buyer(`Pickup completed: ${o.title}`, `You collected ${what} from ${o.seller_name}. Thank you!`),
    ];
  }
  if (event === 'cancelled') {
    // Tell the party that did not cancel.
    const line = `The reservation for ${what} was cancelled.`;
    return actorId === o.buyer_id
      ? [seller(`Cancelled: ${o.title}`, `${o.buyer_name} cancelled. ${line}`)]
      : [buyer(`Cancelled: ${o.title}`, `${o.seller_name} cancelled. ${line}`)];
  }
  return [];
}
