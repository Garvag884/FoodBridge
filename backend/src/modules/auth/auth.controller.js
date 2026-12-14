import * as service from './auth.service.js';

export const register = async (req, res) => res.status(201).json(await service.register(req.body));
export const login = async (req, res) => res.json(await service.login(req.body));
export const demo = async (req, res) => res.json(await service.demoLogin(req.body));
export const me = (req, res) => res.json({ user: service.publicUser(req.user) });
