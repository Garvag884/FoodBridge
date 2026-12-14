import * as service from './orders.service.js';
import { notify } from '../notifications/notifications.service.js';
import { number } from '../../utils/validate.js';

const id = (req) => number(req.params.id, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });

/** Respond with the order, then send messages in the background. */
async function reply(res, req, event, orderPromise, status = 200) {
  const order = await orderPromise;
  const sending = notify(event, order.id, req.user.id).catch(() => {});
  // Serverless functions may be frozen once they respond, so finish sending first there.
  if (process.env.VERCEL) await sending;
  res.status(status).json({ order });
}

export const place = (req, res) => reply(res, req, 'placed', service.place(req.body, req.user), 201);
export const mine = async (req, res) => res.json({ orders: await service.mine(req.user) });
export const incoming = async (req, res) => res.json({ orders: await service.incoming(req.user) });
export const complete = (req, res) => reply(res, req, 'completed', service.complete(id(req), req.body, req.user));
export const cancel = (req, res) => reply(res, req, 'cancelled', service.cancel(id(req), req.user));
