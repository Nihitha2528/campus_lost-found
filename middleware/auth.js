const jwt = require('jsonwebtoken');
const { getSupabase } = require('../config/db');
const { profileOut } = require('../lib/format');

async function protect(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1] : req.cookies?.token;
    if (!token) return res.status(401).json({ message: 'Please log in to continue.' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { data, error } = await getSupabase().from('profiles')
      .select('id,name,email,role').eq('id', decoded.id).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(401).json({ message: 'Account no longer exists.' });
    req.user = profileOut(data);
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired login. Please log in again.' });
  }
}
function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Administrator access required.' });
  next();
}
module.exports = { protect, adminOnly };
