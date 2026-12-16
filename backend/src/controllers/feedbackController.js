import { query } from '../config/db.js';

export async function submitFeedback(req, res, next) {
  try {
    const { stay_id, rating, comments } = req.body;

    if (!stay_id || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'stay_id and rating (1 to 5) are required' });
    }

    // Query 11.1: Ensure stay is ended and no duplicate feedback
    const checkSql = `
      SELECT s.stay_id FROM stays s
      WHERE s.stay_id = ? AND s.actual_check_out IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM feedback f WHERE f.stay_id = s.stay_id)
    `;
    const check = await query(checkSql, [stay_id]);

    if (!check || check.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot submit feedback: Stay has not checked out yet or feedback has already been submitted'
      });
    }

    const insertSql = `
      INSERT INTO feedback (stay_id, rating, comments)
      VALUES (?, ?, ?)
    `;
    const result = await query(insertSql, [stay_id, rating, comments || null]);

    res.status(201).json({
      success: true,
      data: { feedback_id: result.insertId, stay_id, rating }
    });
  } catch (err) {
    next(err);
  }
}

export async function getFeedback(req, res, next) {
  try {
    // Query 11.2: Feedback with room and guest info
    const sql = `
      SELECT f.feedback_id, f.stay_id, f.rating, f.comments, f.created_at,
             rm.room_number, rt.name AS room_type,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name
      FROM feedback f
      JOIN stays s ON s.stay_id = f.stay_id
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      JOIN room_types rt ON rt.room_type_id = rm.room_type_id
      JOIN reservations res ON res.reservation_id = rr.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
      ORDER BY f.created_at DESC
    `;
    const feedbackList = await query(sql);

    // Summary stats
    const statsSql = `SELECT ROUND(AVG(rating), 2) AS avg_rating, COUNT(*) AS total_reviews FROM feedback`;
    const stats = await query(statsSql);

    res.json({
      success: true,
      stats: {
        avg_rating: stats[0]?.avg_rating || 0,
        total_reviews: stats[0]?.total_reviews || 0
      },
      data: feedbackList
    });
  } catch (err) {
    next(err);
  }
}
