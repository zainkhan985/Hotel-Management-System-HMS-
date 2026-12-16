import crypto from 'crypto';
import dotenv from 'dotenv';
import { getConnection } from '../config/db.js';

dotenv.config();

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReservationPublicCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HMS-${raw}`;
}

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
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

export async function runMigration006() {
  const conn = await getConnection();
  try {
    // 1. Extend staff_invites for admin-entered staff details + single-use email token
    const inviteCols = [
      ['first_name', 'ALTER TABLE staff_invites ADD COLUMN first_name VARCHAR(50) NULL AFTER role_id'],
      ['last_name', 'ALTER TABLE staff_invites ADD COLUMN last_name VARCHAR(50) NULL AFTER first_name'],
      ['email', 'ALTER TABLE staff_invites ADD COLUMN email VARCHAR(100) NULL AFTER last_name'],
      ['phone', 'ALTER TABLE staff_invites ADD COLUMN phone VARCHAR(20) NULL AFTER email'],
      ['token_hash', 'ALTER TABLE staff_invites ADD COLUMN token_hash VARCHAR(255) NULL AFTER code'],
      ['email_sent', 'ALTER TABLE staff_invites ADD COLUMN email_sent TINYINT(1) NOT NULL DEFAULT 0 AFTER is_revoked'],
      ['email_error', 'ALTER TABLE staff_invites ADD COLUMN email_error VARCHAR(255) NULL AFTER email_sent'],
    ];

    for (const [col, ddl] of inviteCols) {
      if (!(await columnExists(conn, 'staff_invites', col))) {
        await conn.query(ddl);
      }
    }

    if (!(await indexExists(conn, 'staff_invites', 'uq_staff_invites_token_hash'))) {
      await conn.query('ALTER TABLE staff_invites ADD UNIQUE KEY uq_staff_invites_token_hash (token_hash)');
    }

    // 2. Extend reservations with unguessable public_code + confirmation email tracking
    const resCols = [
      ['public_code', 'ALTER TABLE reservations ADD COLUMN public_code VARCHAR(20) NULL AFTER reservation_id'],
      [
        'confirmation_email_status',
        "ALTER TABLE reservations ADD COLUMN confirmation_email_status ENUM('not_sent', 'sent', 'failed') NOT NULL DEFAULT 'not_sent' AFTER cancel_reason",
      ],
      [
        'confirmation_email_sent_at',
        'ALTER TABLE reservations ADD COLUMN confirmation_email_sent_at DATETIME NULL AFTER confirmation_email_status',
      ],
      [
        'confirmation_email_error',
        'ALTER TABLE reservations ADD COLUMN confirmation_email_error VARCHAR(255) NULL AFTER confirmation_email_sent_at',
      ],
    ];

    for (const [col, ddl] of resCols) {
      if (!(await columnExists(conn, 'reservations', col))) {
        await conn.query(ddl);
      }
    }

    if (!(await indexExists(conn, 'reservations', 'uq_reservations_public_code'))) {
      await conn.query('ALTER TABLE reservations ADD UNIQUE KEY uq_reservations_public_code (public_code)');
    }

    // Backfill existing reservations that do not have a public_code yet
    const [missingCodes] = await conn.query(
      'SELECT reservation_id FROM reservations WHERE public_code IS NULL OR public_code = ""'
    );
    for (const row of missingCodes) {
      let assigned = false;
      for (let attempt = 0; attempt < 5 && !assigned; attempt += 1) {
        const candidate = generateReservationPublicCode();
        try {
          await conn.query('UPDATE reservations SET public_code = ? WHERE reservation_id = ?', [
            candidate,
            row.reservation_id,
          ]);
          assigned = true;
        } catch (err) {
          if (err?.code !== 'ER_DUP_ENTRY') throw err;
        }
      }
    }

    console.log('✓ Migration 006 applied successfully');
  } finally {
    conn.release();
  }
}

if (process.argv[1] && process.argv[1].endsWith('runMigration006.js')) {
  runMigration006()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration 006 failed:', err);
      process.exit(1);
    });
}
