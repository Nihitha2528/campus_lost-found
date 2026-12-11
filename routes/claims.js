const express = require('express');
const { getSupabase } = require('../config/db');
const { protect, adminOnly } = require('../middleware/auth');
const { claimOut } = require('../lib/format');
const router = express.Router();
const CLAIM_SELECT = '*, item:items!claims_item_id_fkey(*, createdBy:profiles!items_created_by_fkey(id,name,email)), claimant:profiles!claims_claimant_id_fkey(id,name,email)';

router.post('/', protect, async (req, res, next) => {
  try {
    const { itemId, message } = req.body;
    if (!itemId || !message?.trim()) return res.status(400).json({ message: 'Item and claim explanation are required.' });
    const db = getSupabase();
    const { data: item, error: itemError } = await db.from('items').select('id,created_by,status').eq('id', itemId).maybeSingle();
    if (itemError) throw itemError;
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (item.created_by === req.user._id) return res.status(400).json({ message: 'You cannot claim your own listing.' });
    if (item.status !== 'open') return res.status(400).json({ message: 'This item is no longer open for claims.' });
    const { data, error } = await db.from('claims').insert({ item_id: itemId, claimant_id: req.user._id, message: message.trim() }).select(CLAIM_SELECT).single();
    if (error?.code === '23505') return res.status(409).json({ message: 'You have already submitted a claim for this item.' });
    if (error) throw error;
    res.status(201).json({ message: 'Claim submitted for review.', claim: claimOut(data) });
  } catch (e) { next(e); }
});

router.get('/mine', protect, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase().from('claims').select(CLAIM_SELECT)
      .eq('claimant_id', req.user._id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ claims: (data || []).map(claimOut) });
  } catch (e) { next(e); }
});

router.get('/received', protect, async (req, res, next) => {
  try {
    const db = getSupabase();
    const { data: owned, error: ownedError } = await db.from('items').select('id').eq('created_by', req.user._id);
    if (ownedError) throw ownedError;
    const ids = (owned || []).map(x => x.id);
    if (!ids.length) return res.json({ claims: [] });
    const { data, error } = await db.from('claims').select(CLAIM_SELECT).in('item_id', ids).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ claims: (data || []).map(claimOut) });
  } catch (e) { next(e); }
});

router.get('/admin/all', protect, adminOnly, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase().from('claims').select(CLAIM_SELECT).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ claims: (data || []).map(claimOut) });
  } catch (e) { next(e); }
});

router.patch('/:id', protect, async (req, res, next) => {
  try {
    const db = getSupabase();
    const { data: claim, error: readError } = await db.from('claims').select('id,item_id,status,item:items!claims_item_id_fkey(id,created_by)').eq('id', req.params.id).maybeSingle();
    if (readError) throw readError;
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    const isOwner = claim.item?.created_by === req.user._id;
    if (!isOwner && req.user.role !== 'admin') return res.status(403).json({ message: 'Only the listing owner or an administrator can review this claim.' });
    if (!['approved','rejected','pending'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid claim status.' });
    const { error: updateError } = await db.from('claims').update({ status: req.body.status }).eq('id', req.params.id);
    if (updateError) throw updateError;
    if (req.body.status === 'approved') {
      const { error } = await db.from('items').update({ status: 'claimed' }).eq('id', claim.item_id);
      if (error) throw error;
    }
    const { data, error } = await db.from('claims').select(CLAIM_SELECT).eq('id', req.params.id).single();
    if (error) throw error;
    res.json({ message: 'Claim status updated.', claim: claimOut(data) });
  } catch (e) { next(e); }
});
module.exports = router;
