import mysql from 'mysql2/promise';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hotel_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  decimalNumbers: true,
};

function getPool() {
  if (!globalThis.__hmsMysqlPool) {
    globalThis.__hmsMysqlPool = mysql.createPool(dbConfig);
  }
  return globalThis.__hmsMysqlPool;
}

export async function query(sql, params = []) {
  const pool = getPool();
  const [rows] = await pool.execute(sql, params);
  return rows;
}

export async function getConnection() {
  const pool = getPool();
  return pool.getConnection();
}
