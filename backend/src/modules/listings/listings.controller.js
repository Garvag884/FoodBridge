import * as service from './listings.service.js';
import { number } from '../../utils/validate.js';

const id = (req) => number(req.params.id, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });

export const browse = (req, res) => res.json({ listings: service.browse(req.query, req.user) });
export const mine = (req, res) => res.json({ listings: service.mine(req.user) });
export const getOne = (req, res) => res.json({ listing: service.getOne(id(req), req.user) });
export const create = (req, res) => res.status(201).json({ listing: service.create(req.body, req.user) });
export const update = (req, res) => res.json({ listing: service.update(id(req), req.body, req.user) });
export const destroy = (req, res) => res.json(service.destroy(id(req), req.user));
