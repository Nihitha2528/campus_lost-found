function profileOut(profile) {
  if (!profile) return null;
  return { _id: profile.id, id: profile.id, name: profile.name, email: profile.email, role: profile.role, createdAt: profile.created_at, updatedAt: profile.updated_at };
}
function itemOut(row) {
  if (!row) return null;
  const owner = row.createdBy || row.profiles || null;
  return {
    _id: row.id, ...row, createdAt: row.created_at, updatedAt: row.updated_at,
    createdBy: profileOut(owner),
  };
}
function claimOut(row) {
  if (!row) return null;
  return {
    _id: row.id, ...row, createdAt: row.created_at, updatedAt: row.updated_at,
    item: row.item ? itemOut(row.item) : row.item,
    claimant: profileOut(row.claimant),
  };
}
module.exports = { profileOut, itemOut, claimOut };
