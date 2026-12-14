import * as service from './orders.service.js';
import { notify } from '../notifications/notifications.service.js';
import { number } from '../../utils/validate.js';

const id = (req) => number(req.params.id, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });

/** Respond with the order, then send messages in the background. */
function reply(res, req, event, order, status = 200) {
  res.status(status).json({ order });
  notify(event, order.id, req.user.id);
}

export const place = (req, res) => reply(res, req, 'placed', service.place(req.body, req.user), 201);
export const mine = (req, res) => res.json({ orders: service.mine(req.user) });
export const incoming = (req, res) => res.json({ orders: service.incoming(req.user) });
export const complete = (req, res) => reply(res, req, 'completed', service.complete(id(req), req.body, req.user));
export const cancel = (req, res) => reply(res, req, 'cancelled', service.cancel(id(req), req.user));
