require('dotenv').config();
const bcrypt = require('bcryptjs');
const { getSupabase } = require('../config/db');

(async () => {
  try {
    const db = getSupabase();
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@saiuniversity.edu.in').toLowerCase();
    const { data: existingAdmin, error: adminReadError } = await db.from('profiles').select('id').eq('email', adminEmail).maybeSingle();
    if (adminReadError) throw adminReadError;
    let admin = existingAdmin;
    if (!admin) {
      const { data, error } = await db.from('profiles').insert({
        name: process.env.ADMIN_NAME || 'Portal Administrator', email: adminEmail,
        password_hash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@12345', 12), role: 'admin'
      }).select('id').single();
      if (error) throw error;
      admin = data;
    }
    const studentEmail = 'student@saiuniversity.edu.in';
    const { data: existingStudent, error: studentReadError } = await db.from('profiles').select('id').eq('email', studentEmail).maybeSingle();
    if (studentReadError) throw studentReadError;
    let student = existingStudent;
    if (!student) {
      const { data, error } = await db.from('profiles').insert({ name: 'Demo Student', email: studentEmail,
        password_hash: await bcrypt.hash('Student@123', 12), role: 'user' }).select('id').single();
      if (error) throw error;
      student = data;
    }
    const { count, error: countError } = await db.from('items').select('id', { count: 'exact', head: true });
    if (countError) throw countError;
    const samples = [
      ['Wireless earbuds','Electronics','White wireless earbuds in a small charging case.','Central Library','found'],
      ['Blue water bottle','Other','Blue insulated bottle with a small sticker near the cap.','Block B - Ground Floor','lost'],
      ['Student ID card','ID Cards','ID card found near the main entrance.','Main Gate','found'],
      ['Engineering mathematics notebook','Books & Notes','A ruled notebook with handwritten mathematics notes.','Academic Block A','lost'],
      ['Black laptop sleeve','Accessories','Black 14-inch laptop sleeve left beside a classroom desk.','Lab 2, Block C','found'],
      ['Grey hoodie','Clothing','Grey hoodie with a zip; size medium.','Sports Complex','lost'],
      ['Keychain with two keys','Keys','Two silver keys attached to a blue keychain.','Cafeteria','found'],
      ['Navy blue backpack','Bags','Navy backpack with a small front pocket.','Parking Area','lost'],
      ['Scientific calculator','Electronics','Black scientific calculator, model details not known.','Room 204, Block A','found'],
      ['Silver wrist watch','Accessories','Silver coloured wrist watch with a round dial.','Auditorium','lost']
    ];
    if (!count) {
      const rows = samples.map((x, i) => ({ title:x[0], category:x[1], description:x[2], location:x[3], type:x[4],
        date:new Date(Date.now() - i * 86400000).toISOString().slice(0,10), created_by:student.id }));
      const { error } = await db.from('items').insert(rows);
      if (error) throw error;
    }
    console.log('Supabase seed complete. Admin:', adminEmail, '| Demo student:', studentEmail);
    console.log('Change the demo passwords before deployment.');
  } catch (error) { console.error('Seed failed:', error.message); process.exitCode = 1; }
})();
