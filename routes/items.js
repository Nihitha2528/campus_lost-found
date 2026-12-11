const express = require('express');
const { getSupabase } = require('../config/db');
const { protect, adminOnly } = require('../middleware/auth');
const { itemOut } = require('../lib/format');
const upload = require('../middleware/upload');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const ITEM_SELECT = '*, createdBy:profiles!items_created_by_fkey(id,name,email)';
const validCategories = ['Electronics','ID Cards','Books & Notes','Clothing','Bags','Keys','Accessories','Other'];
const validStatuses = ['open','claimed','returned','closed'];

router.get('/', async (req, res, next) => {
  try {
    const { q, category, location, type, status, sort } = req.query;
    let query = getSupabase().from('items').select(ITEM_SELECT);
    if (category) query = query.eq('category', category);
    if (location) query = query.ilike('location', `%${String(location).replace(/[%_]/g, '\\$&')}%`);
    if (type) query = query.eq('type', type);
    if (status) query = query.eq('status', status);
    if (q) {
      const term = String(q).replace(/[%_]/g, '\\$&').replace(/[(),]/g, ' ');
      query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`);
    }
    query = query.order('date', { ascending: sort === 'oldest' }).order('created_at', { ascending: sort === 'oldest' }).limit(100);
    const { data, error } = await query;
    if (error) throw error;
    const items = (data || []).map(itemOut);
    res.json({ count: items.length, items });
  } catch (e) { next(e); }
});

router.get('/mine', protect, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase().from('items').select(ITEM_SELECT)
      .eq('created_by', req.user._id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ items: (data || []).map(itemOut) });
  } catch (e) { next(e); }
});

router.post('/', protect, upload.single('image'), async (req, res, next) => {
  try {
    const { title, category, description, location, date, type } = req.body;
    if (![title,category,description,location,date,type].every(Boolean)) return res.status(400).json({ message: 'Please complete all required item fields.' });
    if (!validCategories.includes(category)) return res.status(400).json({ message: 'Please select a valid category.' });
    if (!['lost','found'].includes(type)) return res.status(400).json({ message: 'Listing type must be lost or found.' });
    const payload = { title: title.trim(), category, description: description.trim(), location: location.trim(), date, type,
      image: req.file ? `/uploads/${req.file.filename}` : '', created_by: req.user._id };
    const { data, error } = await getSupabase().from('items').insert(payload).select(ITEM_SELECT).single();
    if (error) throw error;
    res.status(201).json({ message: 'Item report submitted.', item: itemOut(data) });
  } catch (e) { next(e); }
});

router.get('/admin/all', protect, adminOnly, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase().from('items').select(ITEM_SELECT).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ items: (data || []).map(itemOut) });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { data, error } = await getSupabase().from('items').select(ITEM_SELECT).eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ message: 'Item not found.' });
    res.json({ item: itemOut(data) });
  } catch (e) { next(e); }
});

router.patch('/:id', protect, async (req, res, next) => {
  try {
    const db = getSupabase();
    const { data: existing, error: readError } = await db.from('items').select('*').eq('id', req.params.id).maybeSingle();
    if (readError) throw readError;
    if (!existing) return res.status(404).json({ message: 'Item not found.' });
    if (existing.created_by !== req.user._id && req.user.role !== 'admin') return res.status(403).json({ message: 'You can only edit your own listing.' });
    const allowed = ['title','category','description','location','date','status'];
    const update = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) update[k === 'status' ? 'status' : k] = req.body[k]; });
    if (update.category && !validCategories.includes(update.category)) return res.status(400).json({ message: 'Invalid category.' });
    if (update.status && !validStatuses.includes(update.status)) return res.status(400).json({ message: 'Invalid status.' });
    const { data, error } = await db.from('items').update(update).eq('id', req.params.id).select(ITEM_SELECT).single();
    if (error) throw error;
    res.json({ message: 'Item updated.', item: itemOut(data) });
  } catch (e) { next(e); }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const db = getSupabase();
    const { data: item, error: readError } = await db.from('items').select('*').eq('id', req.params.id).maybeSingle();
    if (readError) throw readError;
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (item.created_by !== req.user._id && req.user.role !== 'admin') return res.status(403).json({ message: 'You can only delete your own listing.' });
    const { error } = await db.from('items').delete().eq('id', req.params.id);
    if (error) throw error;
    if (item.image?.startsWith('/uploads/')) fs.unlink(path.join(__dirname, '..', item.image), () => {});
    res.json({ message: 'Listing deleted.' });
  } catch (e) { next(e); }
});
module.exports = router;
