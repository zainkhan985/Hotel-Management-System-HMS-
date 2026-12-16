import dotenv from 'dotenv';
import { getConnection } from '../config/db.js';

dotenv.config();

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

async function constraintExists(conn, tableName, constraintName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    [tableName, constraintName]
  );
  return rows.length > 0;
}

async function indexExists(conn, tableName, indexName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  return rows.length > 0;
}

export async function runMigration005() {
  const conn = await getConnection();
  try {
    // 1. Create penalties table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS penalties (
        penalty_id INT AUTO_INCREMENT PRIMARY KEY,
        reservation_id INT NOT NULL,
        stay_id INT NULL,
        penalty_type ENUM('late_checkout', 'damage', 'smoking', 'lost_key', 'other') NOT NULL DEFAULT 'other',
        amount DECIMAL(10, 2) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        penalty_key VARCHAR(100) NULL,
        is_waived TINYINT(1) NOT NULL DEFAULT 0,
        waived_by INT NULL,
        waived_at DATETIME NULL,
        waive_reason VARCHAR(255) NULL,
        created_by INT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_penalties_key (penalty_key),
        KEY idx_penalties_res (reservation_id),
        KEY idx_penalties_stay (stay_id),
        CONSTRAINT fk_pen_res FOREIGN KEY (reservation_id) REFERENCES reservations(reservation_id) ON DELETE RESTRICT,
        CONSTRAINT fk_pen_stay FOREIGN KEY (stay_id) REFERENCES stays(stay_id) ON DELETE RESTRICT,
        CONSTRAINT fk_pen_waived_by FOREIGN KEY (waived_by) REFERENCES staff(staff_id) ON DELETE RESTRICT,
        CONSTRAINT fk_pen_created_by FOREIGN KEY (created_by) REFERENCES staff(staff_id) ON DELETE RESTRICT,
        CONSTRAINT ck_pen_amount CHECK (amount > 0)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);

    // 2. Link invoice_items to penalties
    if (!(await columnExists(conn, 'invoice_items', 'penalty_id'))) {
      await conn.query('ALTER TABLE invoice_items ADD COLUMN penalty_id INT NULL AFTER order_id');
    }
    if (!(await indexExists(conn, 'invoice_items', 'uq_ii_penalty'))) {
      await conn.query('ALTER TABLE invoice_items ADD UNIQUE KEY uq_ii_penalty (penalty_id)');
    }
    if (!(await constraintExists(conn, 'invoice_items', 'fk_ii_penalty'))) {
      await conn.query(
        'ALTER TABLE invoice_items ADD CONSTRAINT fk_ii_penalty FOREIGN KEY (penalty_id) REFERENCES penalties(penalty_id) ON DELETE RESTRICT'
      );
    }

    // 3. stays.auto_checked_out
    if (!(await columnExists(conn, 'stays', 'auto_checked_out'))) {
      await conn.query('ALTER TABLE stays ADD COLUMN auto_checked_out TINYINT(1) NOT NULL DEFAULT 0 AFTER checked_out_by');
    }

    // 4. service_orders lifecycle ('ordered', 'preparing', 'delivered', 'cancelled') + audit fields
    await conn.query(`
      ALTER TABLE service_orders
      MODIFY COLUMN status ENUM('ordered', 'preparing', 'delivered', 'cancelled') NOT NULL DEFAULT 'ordered'
    `);
    if (!(await columnExists(conn, 'service_orders', 'prepared_at'))) {
      await conn.query('ALTER TABLE service_orders ADD COLUMN prepared_at DATETIME NULL AFTER ordered_at');
    }
    if (!(await columnExists(conn, 'service_orders', 'delivered_at'))) {
      await conn.query('ALTER TABLE service_orders ADD COLUMN delivered_at DATETIME NULL AFTER prepared_at');
    }
    if (!(await columnExists(conn, 'service_orders', 'cancelled_at'))) {
      await conn.query('ALTER TABLE service_orders ADD COLUMN cancelled_at DATETIME NULL AFTER delivered_at');
    }
    if (!(await columnExists(conn, 'service_orders', 'cancelled_by'))) {
      await conn.query('ALTER TABLE service_orders ADD COLUMN cancelled_by INT NULL AFTER cancelled_at');
    }
    if (!(await columnExists(conn, 'service_orders', 'cancel_reason'))) {
      await conn.query('ALTER TABLE service_orders ADD COLUMN cancel_reason VARCHAR(255) NULL AFTER cancelled_by');
    }
    if (!(await constraintExists(conn, 'service_orders', 'fk_so_cancelled_by'))) {
      await conn.query(
        'ALTER TABLE service_orders ADD CONSTRAINT fk_so_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES staff(staff_id) ON DELETE RESTRICT'
      );
    }

    // 5. Clean existing repeated-TLD email typos (e.g. .com.com) and enforce data-layer email validation triggers
    const [dirtyGuests] = await conn.query(
      "SELECT guest_id, email FROM guests WHERE email IS NOT NULL AND email <> ''"
    );
    for (const g of dirtyGuests) {
      const cleaned = g.email.trim().replace(/(\.[a-z0-9-]+)\1+$/i, '$1');
      if (cleaned !== g.email) {
        await conn.query('UPDATE guests SET email = ? WHERE guest_id = ?', [cleaned, g.guest_id]);
      }
    }

    const emailCondition = `
      NEW.email IS NOT NULL AND TRIM(NEW.email) <> '' AND (
        NOT REGEXP_LIKE(TRIM(NEW.email), '^[^[:space:]@]+@[^[:space:]@]+\\\\.[A-Za-z]{2,24}$')
        OR (
          (LENGTH(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1)) - LENGTH(REPLACE(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', ''))) >= 2
          AND SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', -1)
            = SUBSTRING_INDEX(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', -2), '.', 1)
        )
        OR (
          (LENGTH(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1)) - LENGTH(REPLACE(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', ''))) >= 4
          AND SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', -2)
            = SUBSTRING_INDEX(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(NEW.email)), '@', -1), '.', -4), '.', 2)
        )
      )
    `;

    const installEmailTriggers = async (table) => {
      await conn.query(`DROP TRIGGER IF EXISTS trg_${table}_email_bi`);
      await conn.query(`
        CREATE TRIGGER trg_${table}_email_bi
        BEFORE INSERT ON ${table}
        FOR EACH ROW
        BEGIN
          IF ${emailCondition} THEN
            SIGNAL SQLSTATE '45000'
              SET MESSAGE_TEXT = 'Invalid email address: malformed format or repeated domain suffix';
          END IF;
        END
      `);

      await conn.query(`DROP TRIGGER IF EXISTS trg_${table}_email_bu`);
      await conn.query(`
        CREATE TRIGGER trg_${table}_email_bu
        BEFORE UPDATE ON ${table}
        FOR EACH ROW
        BEGIN
          IF ${emailCondition} THEN
            SIGNAL SQLSTATE '45000'
              SET MESSAGE_TEXT = 'Invalid email address: malformed format or repeated domain suffix';
          END IF;
        END
      `);
    };

    await installEmailTriggers('guests');
    await installEmailTriggers('staff');
    if (await columnExists(conn, 'staff_invites', 'email')) {
      await installEmailTriggers('staff_invites');
    }

    console.log('✓ Migration 005 applied successfully');
  } finally {
    conn.release();
  }
}

if (process.argv[1] && process.argv[1].endsWith('runMigration005.js')) {
  runMigration005()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 005 failed:', err);
      process.exit(1);
    });
}
