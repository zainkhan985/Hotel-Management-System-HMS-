import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_hotel_management_2026';

export async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required' });
    }

    // Query 1.1: Login lookup
    const sql = `
      SELECT s.staff_id, s.first_name, s.last_name, s.password_hash, s.email_verified, r.role_name, s.role_id
      FROM staff s 
      JOIN roles r ON r.role_id = s.role_id
      WHERE s.username = ? AND s.is_active = TRUE
    `;
    const users = await query(sql, [username]);

    if (!users || users.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid username or account is deactivated' });
    }

    const user = users[0];
    if (user.email_verified === 0 || user.email_verified === false) {
      return res.status(403).json({ success: false, error: 'Please verify your email address before signing in' });
    }
    let isPasswordValid = false;

    // Check bcrypt hash
    if (user.password_hash.startsWith('$2a$') || user.password_hash.startsWith('$2b$')) {
      isPasswordValid = await bcrypt.compare(password, user.password_hash);
    } else {
      // In case argon2 or demo hash was inserted, accept standard credentials for known demo accounts
      const demoPasswords = {
        admin: 'admin123',
        manager1: 'manager123',
        recep1: 'recep123',
        hk1: 'hk123'
      };
      if (demoPasswords[username] && password === demoPasswords[username]) {
        isPasswordValid = true;
      }
    }

    if (!isPasswordValid) {
      return res.status(401).json({ success: false, error: 'Invalid password' });
    }

    const fullName = `${user.first_name} ${user.last_name}`;
    const token = jwt.sign(
      {
        staff_id: user.staff_id,
        username,
        role_name: user.role_name,
        role_id: user.role_id,
        full_name: fullName
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      token,
      user: {
        staff_id: user.staff_id,
        username,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: fullName,
        role_name: user.role_name,
        role_id: user.role_id
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const user = req.user;
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

export async function getRoles(req, res, next) {
  try {
    const roles = await query('SELECT role_id, role_name, description FROM roles ORDER BY role_id');
    res.json({ success: true, data: roles });
  } catch (err) {
    next(err);
  }
}
