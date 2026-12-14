import * as service from './orders.service.js';
import { number } from '../../utils/validate.js';

const id = (req) => number(req.params.id, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });

export const place = (req, res) => res.status(201).json({ order: service.place(req.body, req.user) });
export const mine = (req, res) => res.json({ orders: service.mine(req.user) });
export const incoming = (req, res) => res.json({ orders: service.incoming(req.user) });
export const complete = (req, res) => res.json({ order: service.complete(id(req), req.body, req.user) });
export const cancel = (req, res) => res.json({ order: service.cancel(id(req), req.user) });
