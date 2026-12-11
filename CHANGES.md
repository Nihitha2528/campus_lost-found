# Database migration: MongoDB to Supabase

- Replaced the Mongoose connection with a server-side Supabase client.
- Replaced Mongoose models and queries with Supabase PostgreSQL queries.
- Added `supabase/schema.sql` for the `profiles`, `items`, and `claims` tables, foreign keys, uniqueness constraint, indexes and RLS.
- Kept the existing Express API paths and response `_id` fields so the frontend and Postman collections continue to work.
- Kept the existing bcrypt password hashing and JWT login flow; this project does not use Supabase Auth in this migration.
- Updated the seed script and environment variable template.
- Image files are still stored locally in `uploads/`; Supabase Storage is not wired in this version.
- Existing MongoDB data is not copied automatically.
