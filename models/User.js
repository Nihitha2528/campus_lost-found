// User records are stored in the Supabase public.profiles table.
// Password hashes are never returned by API responses.
module.exports = { table: 'profiles' };
