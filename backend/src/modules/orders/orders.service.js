import crypto from 'node:crypto';
import { transaction } from '../../db/database.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { number, oneOf } from '../../utils/validate.js';
import { findById as findListing } from '../listings/listings.repository.js';
import { refreshStatus } from '../listings/listings.status.js';
import * as repo from './orders.repository.js';

/** The pickup code is the buyer's proof, so sellers never receive it from the API. */
export const toDto = (o, viewer) => ({
  id: o.id, listingId: o.listing_id, buyerId: o.buyer_id, sellerId: o.seller_id, type: o.type,
  title: o.title, category: o.category, unit: o.unit, quantity: o.quantity, unitPrice: o.unit_price,
  amount: o.amount, kg: o.kg, meals: o.meals, status: o.status, createdAt: o.created_at,
  completedAt: o.completed_at, pickupBy: o.expires_at,
  sellerName: o.seller_name, buyerName: o.buyer_name,
  ...(viewer.id === o.buyer_id
    ? { pickupCode: o.pickup_code, pickupAddress: o.seller_address, sellerPhone: o.seller_phone,
        pickupArea: o.seller_area, pickupLat: o.seller_lat, pickupLng: o.seller_lng }
    : { buyerPhone: o.buyer_phone }),
});

/** BUY (priced) or CLAIM (free) some quantity of a listing. */
export async function place(body, buyer) {
  const listingId = number(body.listingId, 'listingId', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });
  const quantity = number(body.quantity, 'Quantity', { min: 1, max: 10000, integer: true });
  const action = oneOf(body.action, ['BUY', 'CLAIM'], 'action');

  return transaction(async () => {
    const listing = await findListing(listingId);
    if (!listing) throw notFound('Listing not found');
    const expected = listing.mode === 'SELL' ? 'BUY' : 'CLAIM';
    if (action !== expected) throw badRequest(`This listing must be ${expected === 'BUY' ? 'bought' : 'claimed'}`);
    // Guard against a price change between viewing and confirming.
    if (action === 'BUY' && body.expectedUnitPrice !== listing.price) {
      throw conflict(`The price is now ₹${listing.price}. Review and confirm again.`);
    }
    if ((await repo.takeStock(listingId, quantity)).changes !== 1) {
      throw conflict('That quantity is no longer available');
    }
    const id = await repo.insert({
      listingId, quantity, type: action, buyerId: buyer.id, sellerId: listing.provider_id,
      unitPrice: listing.price, amount: listing.price * quantity,
      kg: listing.kg_per_unit * quantity, meals: listing.meals_per_unit * quantity,
      pickupCode: String(crypto.randomInt(100000, 1000000)),
    });
    await refreshStatus(listingId);
    return toDto(await repo.findById(id), buyer);
  });
}

/** Only a pending order can change; a second request arriving at the same time gets 409. */
async function close(id, status) {
  if ((await repo.setStatus(id, status)).changes !== 1) throw conflict('This order was already updated. Refresh and check.');
}

async function pendingOrder(id) {
  const order = await repo.findById(id);
  if (!order) throw notFound('Order not found');
  return order;
}

/** Seller confirms the handover by entering the code the buyer shows. */
export async function complete(id, body, seller) {
  return transaction(async () => {
    const order = await pendingOrder(id);
    if (order.seller_id !== seller.id) throw forbidden();
    if (order.status !== 'RESERVED') throw conflict(`Order is already ${order.status.toLowerCase()}`);
    if (String(body.pickupCode ?? '').trim() !== order.pickup_code) throw badRequest('Pickup code does not match');
    await close(id, 'COMPLETED');
    await refreshStatus(order.listing_id);
    return toDto(await repo.findById(id), seller);
  });
}

/** Either party can cancel a pending order; the stock goes back on the shelf. */
export async function cancel(id, user) {
  return transaction(async () => {
    const order = await pendingOrder(id);
    if (![order.buyer_id, order.seller_id].includes(user.id)) throw forbidden();
    if (order.status !== 'RESERVED') throw conflict(`Order is already ${order.status.toLowerCase()}`);
    await close(id, 'CANCELLED');
    await repo.returnStock(order.listing_id, order.quantity);
    await refreshStatus(order.listing_id);
    return toDto(await repo.findById(id), user);
  });
}

export const mine = async (user) => (await repo.findByBuyer(user.id)).map((o) => toDto(o, user));
export const incoming = async (user) => (await repo.findBySeller(user.id)).map((o) => toDto(o, user));
