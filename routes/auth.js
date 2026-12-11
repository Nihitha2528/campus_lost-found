const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/db');
const { profileOut } = require('../lib/format');
const { protect } = require('../middleware/auth');
const router = express.Router();
const tokenFor = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const { data, error } = await getSupabase().from('profiles').insert({
      name: name.trim(), email: normalizedEmail, password_hash: passwordHash, role: 'user'
    }).select('id,name,email,role').single();
    if (error?.code === '23505') return res.status(409).json({ message: 'An account with this email already exists.' });
    if (error) throw error;
    res.status(201).json({ token: tokenFor(data.id), user: profileOut(data) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { data, error } = await getSupabase().from('profiles')
      .select('id,name,email,role,password_hash').eq('email', (email || '').trim().toLowerCase()).maybeSingle();
    if (error) throw error;
    if (!data || !await bcrypt.compare(password || '', data.password_hash))
      return res.status(401).json({ message: 'Incorrect email or password.' });
    const user = profileOut(data);
    res.json({ token: tokenFor(data.id), user });
  } catch (e) { next(e); }
});

router.get('/me', protect, (req, res) => res.json({ user: req.user }));
module.exports = router;
