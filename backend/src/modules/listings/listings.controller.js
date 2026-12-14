import * as service from './listings.service.js';
import { number } from '../../utils/validate.js';

const id = (req) => number(req.params.id, 'id', { min: 1, max: Number.MAX_SAFE_INTEGER, integer: true });

export const browse = async (req, res) => res.json({ listings: await service.browse(req.query, req.user) });
export const mine = async (req, res) => res.json({ listings: await service.mine(req.user) });
export const getOne = async (req, res) => res.json({ listing: await service.getOne(id(req), req.user) });
export const create = async (req, res) => res.status(201).json({ listing: await service.create(req.body, req.user) });
export const update = async (req, res) => res.json({ listing: await service.update(id(req), req.body, req.user) });
export const destroy = async (req, res) => res.json(await service.destroy(id(req), req.user));
