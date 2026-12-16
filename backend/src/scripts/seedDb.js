import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

async function seedDemoData() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'hotel_db';

  console.log(`Connecting to ${database} to insert rich demo data...`);

  let conn;
  try {
    conn = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      multipleStatements: true
    });
    await conn.query("SET time_zone = '+00:00';");

    // 1. Check or insert guests
    console.log('Seeding demo guests...');
    await conn.query(`
      INSERT INTO guests (first_name, last_name, gender, date_of_birth, email, phone, nationality, address, city, id_type, id_number)
      VALUES 
        ('Bilal', 'Ahmed', 'M', '1990-05-14', 'bilal@example.com', '0321-5551234', 'Pakistani', '12 Canal Road', 'Lahore', 'CNIC', '35202-1234567-1'),
        ('Sara', 'Malik', 'F', '1994-08-22', 'sara@example.com', '0333-7778899', 'Pakistani', 'Plot 45, Clifton', 'Karachi', 'Passport', 'AB1234567'),
        ('David', 'Miller', 'M', '1985-03-10', 'david.miller@example.com', '0345-9988776', 'British', 'Baker Street 221', 'London', 'Passport', 'GB9876543'),
        ('Fatima', 'Noor', 'F', '1998-11-04', 'fatima.n@example.com', '0312-3344556', 'Pakistani', 'Sector F-7/2', 'Islamabad', 'CNIC', '61101-7654321-2')
      ON DUPLICATE KEY UPDATE first_name = VALUES(first_name);
    `);

    // 2. Fetch staff IDs & guest IDs & room IDs
    const [staffRows] = await conn.query("SELECT staff_id, username FROM staff");
    const recepId = staffRows.find(s => s.username === 'recep1')?.staff_id || staffRows[0]?.staff_id || 1;
    const hkId = staffRows.find(s => s.username === 'hk1')?.staff_id || 1;

    const [guestRows] = await conn.query("SELECT guest_id, email FROM guests");
    const g1 = guestRows.find(g => g.email === 'bilal@example.com')?.guest_id || 1;
    const g2 = guestRows.find(g => g.email === 'sara@example.com')?.guest_id || 2;
    const g3 = guestRows.find(g => g.email === 'david.miller@example.com')?.guest_id || 3;

    const [roomRows] = await conn.query("SELECT room_id, room_number FROM rooms");
    const r201 = roomRows.find(r => r.room_number === '201')?.room_id || 4;
    const r203 = roomRows.find(r => r.room_number === '203')?.room_id || 6;
    const r301 = roomRows.find(r => r.room_number === '301')?.room_id || 7;

    // 3. Insert demo reservations
    console.log('Seeding demo reservations...');
    const [resResult] = await conn.query(`
      INSERT INTO reservations (guest_id, created_by, source, check_in_date, check_out_date, adults, children, status, special_requests)
      VALUES 
        (?, ?, 'walk_in', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 2 DAY), 2, 1, 'checked_in', 'Quiet floor please'),
        (?, ?, 'phone', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 3 DAY), 2, 0, 'checked_in', 'High floor city view'),
        (?, ?, 'online', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 4 DAY), 1, 0, 'confirmed', 'Airport pickup')
    `, [g1, recepId, g2, recepId, g3, recepId]);

    const res1 = resResult.insertId;
    const res2 = res1 + 1;
    const res3 = res1 + 2;

    // Reservation rooms
    await conn.query(`
      INSERT INTO reservation_rooms (reservation_id, room_id, rate_per_night)
      VALUES 
        (?, ?, 9500.00),
        (?, ?, 14000.00),
        (?, ?, 6000.00)
    `, [res1, r201, res2, r203, res3, roomRows[0]?.room_id || 1]);

    const [rrRows] = await conn.query("SELECT reservation_room_id, reservation_id, room_id FROM reservation_rooms WHERE reservation_id IN (?, ?)", [res1, res2]);
    const rr1 = rrRows.find(r => r.reservation_id === res1)?.reservation_room_id;
    const rr2 = rrRows.find(r => r.reservation_id === res2)?.reservation_room_id;

    // Stays
    if (rr1 && rr2) {
      await conn.query(`
        INSERT INTO stays (reservation_room_id, actual_check_in, checked_in_by)
        VALUES 
          (?, UTC_TIMESTAMP(), ?),
          (?, UTC_TIMESTAMP(), ?)
      `, [rr1, recepId, rr2, recepId]);

      // Update room statuses to occupied
      await conn.query(`UPDATE rooms SET status = 'occupied' WHERE room_id IN (?, ?)`, [r201, r203]);
    }

    // Cleaning task
    await conn.query(`UPDATE rooms SET status = 'cleaning', notes = 'Post-checkout cleaning' WHERE room_id = ?`, [r301]);
    await conn.query(`
      INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
      VALUES (?, ?, 'in_progress', 'Post-checkout cleaning')
    `, [r301, hkId]);

    console.log('✓ Demo data seeded successfully.');
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
  } finally {
    if (conn) await conn.end();
  }
}

seedDemoData();
