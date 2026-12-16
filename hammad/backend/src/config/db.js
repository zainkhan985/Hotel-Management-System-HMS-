import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { mockDb } from '../data/mockStore.js';

dotenv.config();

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
  decimalNumbers: true
};

let pool = null;
let isConnected = false;
let connectionError = null;

try {
  pool = mysql.createPool(dbConfig);
} catch (err) {
  connectionError = err.message;
}

export async function testConnection() {
  if (!pool) return { connected: false, error: connectionError, mode: 'mock' };
  try {
    const connection = await pool.getConnection();
    await connection.query("SET time_zone = '+00:00'");
    const [rows] = await connection.query("SELECT VERSION() as version, DATABASE() as db");
    connection.release();
    isConnected = true;
    connectionError = null;
    return {
      connected: true,
      mode: 'mysql',
      version: rows[0]?.version,
      database: rows[0]?.db
    };
  } catch (err) {
    isConnected = false;
    connectionError = err.message;
    return {
      connected: false,
      mode: 'mock',
      error: err.message,
      code: err.code
    };
  }
}

export async function query(sql, params = []) {
  if (isConnected && pool) {
    try {
      const [results] = await pool.query(sql, params);
      return results;
    } catch (err) {
      console.error('MySQL Query Error:', err.message, '\nSQL:', sql);
      throw err;
    }
  } else {
    // Check if we can connect now
    const status = await testConnection();
    if (status.connected && pool) {
      const [results] = await pool.query(sql, params);
      return results;
    }
    // Fallback to mock store for seamless developer experience
    return mockDb.query(sql, params);
  }
}

export async function getConnection() {
  if (isConnected && pool) {
    const connection = await pool.getConnection();
    await connection.query("SET time_zone = '+00:00'");
    return connection;
  }
  const status = await testConnection();
  if (status.connected && pool) {
    const connection = await pool.getConnection();
    await connection.query("SET time_zone = '+00:00'");
    return connection;
  }
  // Mock connection with transaction simulation
  return mockDb.getConnection();
}

export function getDbStatus() {
  return {
    connected: isConnected,
    mode: isConnected ? 'mysql' : 'mock',
    error: connectionError,
    config: {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      database: dbConfig.database
    }
  };
}

export default {
  query,
  getConnection,
  testConnection,
  getDbStatus,
  pool
};
