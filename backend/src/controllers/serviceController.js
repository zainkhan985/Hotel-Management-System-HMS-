import { query, getConnection } from '../config/db.js';

export async function getServices(req, res, next) {
  try {
    const { category, all } = req.query;

    let sql = `SELECT service_id, name, category, price, is_active FROM services`;
    const where = [];
    const params = [];

    if (!all || all === 'false') {
      where.push('is_active = TRUE');
    }
    if (category) {
      where.push('category = ?');
      params.push(category);
    }

    if (where.length > 0) {
      sql += ` WHERE ${where.join(' AND ')}`;
    }

    sql += ` ORDER BY category, name`;

    const services = await query(sql, params);
    res.json({ success: true, data: services });
  } catch (err) {
    next(err);
  }
}

export async function createService(req, res, next) {
  try {
    const { name, category, price } = req.body;
    if (!name || !price || !category) {
      return res.status(400).json({ success: false, error: 'Name, category, and price are required' });
    }

    const result = await query(
      'INSERT INTO services (name, category, price, is_active) VALUES (?, ?, ?, TRUE)',
      [name, category, price]
    );

    res.status(201).json({
      success: true,
      data: { service_id: result.insertId, name, category, price }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    const serviceId = req.params.id;
    const { name, category, price, is_active } = req.body;

    const updates = [];
    const params = [];

    if (name) { updates.push('name = ?'); params.push(name); }
    if (category) { updates.push('category = ?'); params.push(category); }
    if (price !== undefined) { updates.push('price = ?'); params.push(price); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: 'No fields to update' });
    }

    params.push(serviceId);
    await query(`UPDATE services SET ${updates.join(', ')} WHERE service_id = ?`, params);

    res.json({ success: true, message: 'Service updated' });
  } catch (err) {
    next(err);
  }
}

export async function placeOrder(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const { stay_id, service_id, quantity = 1, items } = req.body;
    const staffId = req.user?.staff_id || 1;

    // Support both batch `items: [{ service_id, quantity }]` and single `{ service_id, quantity }`
    const orderItems = Array.isArray(items) && items.length > 0
      ? items
      : (service_id ? [{ service_id, quantity }] : []);

    if (!stay_id || orderItems.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'stay_id and at least one service item with positive quantity are required'
      });
    }

    for (const it of orderItems) {
      if (!it.service_id || !Number.isInteger(Number(it.quantity)) || Number(it.quantity) <= 0) {
        return res.status(400).json({
          success: false,
          error: 'Each order item must have a valid service_id and positive integer quantity'
        });
      }
    }

    await conn.beginTransaction();
    inTransaction = true;

    const [stayRows] = await conn.query(
      'SELECT stay_id FROM stays WHERE stay_id = ? AND actual_check_out IS NULL FOR UPDATE',
      [stay_id]
    );
    if (stayRows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'Order could not be placed: Stay is not active or already checked out'
      });
    }

    const createdOrders = [];
    for (const it of orderItems) {
      const qty = Number(it.quantity);
      const [svcRows] = await conn.query(
        'SELECT service_id, name, price FROM services WHERE service_id = ? AND is_active = TRUE',
        [it.service_id]
      );
      if (svcRows.length === 0) {
        await conn.rollback();
        inTransaction = false;
        return res.status(400).json({
          success: false,
          error: `Service ID ${it.service_id} not found or is inactive`
        });
      }

      const unitPrice = Number(svcRows[0].price);
      const [ins] = await conn.query(
        `INSERT INTO service_orders (stay_id, service_id, quantity, unit_price, status, ordered_by)
         VALUES (?, ?, ?, ?, 'ordered', ?)`,
        [stay_id, it.service_id, qty, unitPrice, staffId]
      );

      createdOrders.push({
        order_id: ins.insertId,
        service_id: Number(it.service_id),
        service_name: svcRows[0].name,
        quantity: qty,
        unit_price: unitPrice,
        status: 'ordered'
      });
    }

    await conn.commit();
    inTransaction = false;

    res.status(201).json({
      success: true,
      data: createdOrders.length === 1 ? createdOrders[0] : createdOrders,
      orders: createdOrders
    });
  } catch (err) {
    if (inTransaction) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

const ALLOWED_ORDER_TRANSITIONS = {
  ordered: new Set(['preparing', 'delivered', 'cancelled']),
  preparing: new Set(['delivered', 'cancelled']),
  delivered: new Set([]),
  cancelled: new Set([])
};

export async function updateOrderStatus(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const orderId = req.params.id;
    const { status, quantity, cancel_reason } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!['ordered', 'preparing', 'delivered', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid order status' });
    }

    await conn.beginTransaction();
    inTransaction = true;

    const [orderRows] = await conn.query(
      `SELECT so.order_id, so.status, so.quantity, s.actual_check_out
       FROM service_orders so
       JOIN stays s ON s.stay_id = so.stay_id
       WHERE so.order_id = ?
       FOR UPDATE`,
      [orderId]
    );
    if (orderRows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(404).json({ success: false, error: 'Service order not found' });
    }

    if (orderRows[0].actual_check_out !== null) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'Cannot modify order: Guest stay is already checked out'
      });
    }

    const currentStatus = orderRows[0].status;
    if (currentStatus === status) {
      await conn.rollback();
      inTransaction = false;
      return res.json({ success: true, message: `Order is already ${status}` });
    }

    const allowedNext = ALLOWED_ORDER_TRANSITIONS[currentStatus] || new Set();
    if (!allowedNext.has(status)) {
      await conn.rollback();
      inTransaction = false;
      const reasonMsg = currentStatus === 'delivered'
        ? 'Cannot cancel or modify an order that has already been delivered to the guest.'
        : `Cannot transition order from '${currentStatus}' to '${status}'.`;
      return res.status(400).json({ success: false, error: reasonMsg });
    }

    // Verify order has not already been billed on an invoice
    const [billedCheck] = await conn.query('SELECT 1 FROM invoice_items WHERE order_id = ?', [orderId]);
    if (billedCheck.length > 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({ success: false, error: 'Cannot modify order: Already billed on an invoice' });
    }

    const updates = ['status = ?'];
    const params = [status];

    if (status === 'preparing') {
      updates.push('prepared_at = COALESCE(prepared_at, UTC_TIMESTAMP())');
    } else if (status === 'delivered') {
      updates.push('delivered_at = COALESCE(delivered_at, UTC_TIMESTAMP())');
    } else if (status === 'cancelled') {
      updates.push('cancelled_at = COALESCE(cancelled_at, UTC_TIMESTAMP())');
      updates.push('cancelled_by = ?');
      params.push(staffId);
      updates.push('cancel_reason = ?');
      params.push((cancel_reason && String(cancel_reason).trim()) || 'Cancelled before delivery');
    }

    if (quantity !== undefined && Number(quantity) > 0 && status !== 'cancelled') {
      updates.push('quantity = ?');
      params.push(Number(quantity));
    }

    params.push(orderId);
    await conn.query(`UPDATE service_orders SET ${updates.join(', ')} WHERE order_id = ?`, params);

    await conn.commit();
    inTransaction = false;

    res.json({ success: true, message: `Order updated to ${status}` });
  } catch (err) {
    if (inTransaction) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

export async function getServiceQueue(req, res, next) {
  try {
    const { status, include_closed } = req.query;
    const whereClauses = [];
    const params = [];

    // Exclude orders for already checked-out stays or already billed on an invoice from the active working queue
    if (include_closed !== 'true') {
      whereClauses.push('s.actual_check_out IS NULL');
      whereClauses.push('NOT EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.order_id = so.order_id)');
    }

    if (status && ['ordered', 'preparing', 'delivered', 'cancelled'].includes(status)) {
      whereClauses.push('so.status = ?');
      params.push(status);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const sql = `
      SELECT so.order_id, so.stay_id, rm.room_number, sv.name AS service_name, sv.category,
             so.quantity, so.unit_price, (so.quantity * so.unit_price) AS line_total,
             so.status, so.ordered_at, so.prepared_at, so.delivered_at,
             so.cancelled_at, so.cancel_reason,
             (s.actual_check_out IS NOT NULL) AS is_checked_out,
             EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.order_id = so.order_id) AS is_billed,
             CONCAT(st.first_name, ' ', st.last_name) AS taken_by,
             CONCAT(cb.first_name, ' ', cb.last_name) AS cancelled_by_name
      FROM service_orders so
      JOIN stays s ON s.stay_id = so.stay_id
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      JOIN services sv ON sv.service_id = so.service_id
      JOIN staff st ON st.staff_id = so.ordered_by
      LEFT JOIN staff cb ON cb.staff_id = so.cancelled_by
      ${whereSql}
      ORDER BY FIELD(so.status, 'ordered', 'preparing', 'delivered', 'cancelled'), so.ordered_at DESC
      LIMIT 150
    `;
    const orders = await query(sql, params);
    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
}
