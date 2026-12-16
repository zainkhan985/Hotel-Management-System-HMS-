import dotenv from 'dotenv';
import { getConnection } from '../config/db.js';
import { drainWaitingQueue } from '../services/housekeepingAssignmentService.js';
import { ALPHA_ONLY_REGEX, DIGIT_ONLY_REGEX, CNIC_REGEX } from '../utils/validators.js';

dotenv.config();

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

export async function runMigration007() {
  const conn = await getConnection();
  try {
    // 1. Add guests.phone_country_code
    if (!(await columnExists(conn, 'guests', 'phone_country_code'))) {
      await conn.query('ALTER TABLE guests ADD COLUMN phone_country_code VARCHAR(6) NULL AFTER email');
    }

    // 2. Create maintenance_expenses table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS maintenance_expenses (
        expense_id  INT            NOT NULL AUTO_INCREMENT,
        room_id     INT            NOT NULL,
        amount      DECIMAL(10,2)  NOT NULL,
        description VARCHAR(255)   NOT NULL,
        recorded_by INT            NULL DEFAULT NULL,
        created_at  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT pk_maintenance_expenses PRIMARY KEY (expense_id),
        CONSTRAINT ck_maint_exp_amount CHECK (amount >= 0),
        CONSTRAINT fk_maint_exp_room FOREIGN KEY (room_id) REFERENCES rooms (room_id) ON DELETE RESTRICT,
        CONSTRAINT fk_maint_exp_staff FOREIGN KEY (recorded_by) REFERENCES staff (staff_id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);

    // 3. Assign any existing unassigned pending housekeeping tasks
    await conn.beginTransaction();
    const drained = await drainWaitingQueue(conn);
    await conn.commit();
    console.log(`✓ Assigned ${drained.length} previously unassigned housekeeping task(s)`);

    // 4. Audit existing rows violating Rule 1 & Rule 2 (report only — do not break app)
    const [guests] = await conn.query('SELECT guest_id, first_name, last_name, city, nationality, phone, id_type, id_number FROM guests');
    const flaggedGuests = [];
    for (const g of guests) {
      const issues = [];
      if (g.first_name && !ALPHA_ONLY_REGEX.test(g.first_name)) issues.push(`first_name="${g.first_name}"`);
      if (g.last_name && !ALPHA_ONLY_REGEX.test(g.last_name)) issues.push(`last_name="${g.last_name}"`);
      if (g.city && !ALPHA_ONLY_REGEX.test(g.city)) issues.push(`city="${g.city}"`);
      if (g.nationality && !ALPHA_ONLY_REGEX.test(g.nationality)) issues.push(`nationality="${g.nationality}"`);
      if (g.phone && !DIGIT_ONLY_REGEX.test(g.phone)) issues.push(`phone="${g.phone}"`);
      if (g.id_type === 'CNIC' && g.id_number && !CNIC_REGEX.test(g.id_number)) issues.push(`CNIC="${g.id_number}"`);
      if (issues.length) flaggedGuests.push({ guest_id: g.guest_id, issues });
    }

    const [staff] = await conn.query('SELECT staff_id, first_name, last_name, phone FROM staff');
    const flaggedStaff = [];
    for (const s of staff) {
      const issues = [];
      if (s.first_name && !ALPHA_ONLY_REGEX.test(s.first_name)) issues.push(`first_name="${s.first_name}"`);
      if (s.last_name && !ALPHA_ONLY_REGEX.test(s.last_name)) issues.push(`last_name="${s.last_name}"`);
      if (s.phone && !DIGIT_ONLY_REGEX.test(s.phone)) issues.push(`phone="${s.phone}"`);
      if (issues.length) flaggedStaff.push({ staff_id: s.staff_id, issues });
    }

    console.log(`✓ Migration 007 applied successfully`);
    console.log(`Audit — flagged guests: ${flaggedGuests.length}`, JSON.stringify(flaggedGuests.slice(0, 15)));
    console.log(`Audit — flagged staff: ${flaggedStaff.length}`, JSON.stringify(flaggedStaff.slice(0, 15)));
  } finally {
    conn.release();
  }
}

if (process.argv[1] && process.argv[1].endsWith('runMigration007.js')) {
  runMigration007()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 007 failed:', err);
      process.exit(1);
    });
}
