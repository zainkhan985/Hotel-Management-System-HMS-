import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'hotel_db';

  console.log(`Connecting to MySQL at ${host}:${port} as ${user}...`);

  let connection;
  try {
    // 1. Connect without database first
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true
    });
    console.log('✓ Connected to MySQL server.');

    // 2. Create database
    console.log(`Ensuring database '${database}' exists...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`);
    await connection.query(`USE \`${database}\`;`);
    await connection.query(`SET time_zone = '+00:00';`);
    console.log(`✓ Using database '${database}'.`);

    // 3. Read hotel_db.sql
    const schemaPath = path.resolve(__dirname, '../../../database/hotel_db.sql');
    if (!fs.existsSync(schemaPath)) {
      console.error(`Error: Schema file not found at ${schemaPath}`);
      process.exit(1);
    }

    console.log('Reading and executing schema from hotel_db.sql...');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    // Clean comments and execute statements
    await connection.query(schemaSql);
    console.log('✓ Schema and base seed data created successfully.');

    // 4. Seed initial staff with bcrypt hashes
    console.log('Seeding staff accounts with bcrypt passwords...');
    const [roles] = await connection.query('SELECT role_id, role_name FROM roles');
    const roleMap = {};
    roles.forEach(r => { roleMap[r.role_name] = r.role_id; });

    const adminHash = await bcrypt.hash('admin123', 10);
    const mgrHash = await bcrypt.hash('manager123', 10);
    const recepHash = await bcrypt.hash('recep123', 10);
    const hkHash = await bcrypt.hash('hk123', 10);

    const staffUsers = [
      { role: 'Admin', first_name: 'Ayesha', last_name: 'Khan', username: 'admin', hash: adminHash, email: 'admin@hotel.pk', phone: '0300-1111111' },
      { role: 'Manager', first_name: 'Usman', last_name: 'Raza', username: 'manager1', hash: mgrHash, email: 'usman@hotel.pk', phone: '0300-2222222' },
      { role: 'Receptionist', first_name: 'Hina', last_name: 'Shah', username: 'recep1', hash: recepHash, email: 'hina@hotel.pk', phone: '0300-3333333' },
      { role: 'Housekeeping', first_name: 'Imran', last_name: 'Ali', username: 'hk1', hash: hkHash, email: 'imran@hotel.pk', phone: '0300-4444444' }
    ];

    for (const s of staffUsers) {
      const roleId = roleMap[s.role];
      if (roleId) {
        await connection.query(
          `INSERT INTO staff (role_id, first_name, last_name, username, password_hash, email, email_verified, phone, hire_date, is_active)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, CURDATE(), 1)
           ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), email_verified = 1, is_active = 1`,
          [roleId, s.first_name, s.last_name, s.username, s.hash, s.email, s.phone]
        );
      }
    }
    console.log('✓ Staff accounts initialized:');
    console.log('   - admin / admin123 (Admin)');
    console.log('   - manager1 / manager123 (Manager)');
    console.log('   - recep1 / recep123 (Receptionist)');
    console.log('   - hk1 / hk123 (Housekeeping)');

    console.log('\n Database initialization completed successfully!');
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\nHint: Please verify your DB_PASSWORD in backend/.env');
    }
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase();
