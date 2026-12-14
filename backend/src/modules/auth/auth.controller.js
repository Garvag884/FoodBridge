import * as service from './auth.service.js';

export const register = (req, res) => res.status(201).json(service.register(req.body));
export const login = (req, res) => res.json(service.login(req.body));
export const demo = (req, res) => res.json(service.demoLogin(req.body));
export const me = (req, res) => res.json({ user: service.publicUser(req.user) });
