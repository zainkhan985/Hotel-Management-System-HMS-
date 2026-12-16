import { query } from '../config/db.js';

function getSeasonFromMonth(monthNum) {
  if (monthNum === 12 || monthNum <= 2) return 'Winter';
  if (monthNum >= 3 && monthNum <= 5) return 'Spring';
  if (monthNum >= 6 && monthNum <= 8) return 'Summer';
  return 'Autumn';
}

function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym || 'Unknown';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export async function getAnalytics(req, res, next) {
  try {
    // 1. Monthly invoice revenue
    const monthlyRevSql = `
      SELECT DATE_FORMAT(issue_date, '%Y-%m') AS month,
             COUNT(*) AS total_invoices,
             COALESCE(SUM(subtotal), 0) AS subtotal,
             COALESCE(SUM(tax_amount), 0) AS tax,
             COALESCE(SUM(discount_amount), 0) AS discounts,
             COALESCE(SUM(total_amount), 0) AS total_revenue,
             COALESCE(SUM(subtotal - discount_amount), 0) AS invoiced_net
      FROM invoices
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `;
    const monthlyRevenue = await query(monthlyRevSql);

    // 2. Monthly payments (net of refunds)
    const monthlyPaySql = `
      SELECT DATE_FORMAT(paid_at, '%Y-%m') AS month,
             COUNT(*) AS payments_count,
             COALESCE(SUM(amount), 0) AS net_collected,
             COALESCE(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 0) AS refunds
      FROM payments
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `;
    const monthlyPayments = await query(monthlyPaySql);

    // 2b. Monthly maintenance expenses
    const monthlyMaintSql = `
      SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
             COUNT(*) AS expense_count,
             COALESCE(SUM(amount), 0) AS maintenance_expenses
      FROM maintenance_expenses
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `;
    const monthlyMaintenance = await query(monthlyMaintSql);

    // Merge monthly invoices, payments & maintenance expenses into unified Monthly & Seasonal Profit breakdown
    const monthMap = new Map();
    monthlyRevenue.forEach((row) => {
      monthMap.set(row.month, {
        month: row.month,
        month_label: formatMonthLabel(row.month),
        season: getSeasonFromMonth(Number(row.month.split('-')[1])),
        total_invoices: Number(row.total_invoices || 0),
        invoiced_net: Number(row.invoiced_net || 0),
        tax: Number(row.tax || 0),
        discounts: Number(row.discounts || 0),
        total_revenue: Number(row.total_revenue || 0),
        payments_count: 0,
        net_collected: 0,
        refunds: 0,
        maintenance_expenses: 0,
      });
    });

    monthlyPayments.forEach((row) => {
      const existing = monthMap.get(row.month) || {
        month: row.month,
        month_label: formatMonthLabel(row.month),
        season: getSeasonFromMonth(Number(row.month.split('-')[1])),
        total_invoices: 0,
        invoiced_net: 0,
        tax: 0,
        discounts: 0,
        total_revenue: 0,
        payments_count: 0,
        net_collected: 0,
        refunds: 0,
        maintenance_expenses: 0,
      };
      existing.payments_count = Number(row.payments_count || 0);
      existing.net_collected = Number(row.net_collected || 0);
      existing.refunds = Number(row.refunds || 0);
      monthMap.set(row.month, existing);
    });

    let totalMaintenanceExpenses = 0;
    monthlyMaintenance.forEach((row) => {
      const amt = Number(row.maintenance_expenses || 0);
      totalMaintenanceExpenses += amt;
      const existing = monthMap.get(row.month) || {
        month: row.month,
        month_label: formatMonthLabel(row.month),
        season: getSeasonFromMonth(Number(row.month.split('-')[1])),
        total_invoices: 0,
        invoiced_net: 0,
        tax: 0,
        discounts: 0,
        total_revenue: 0,
        payments_count: 0,
        net_collected: 0,
        refunds: 0,
        maintenance_expenses: 0,
      };
      existing.maintenance_expenses = amt;
      monthMap.set(row.month, existing);
    });

    const monthlyProfit = Array.from(monthMap.values())
      .map((m) => ({
        ...m,
        net_profit: (m.payments_count > 0 ? m.net_collected : m.invoiced_net) - (m.maintenance_expenses || 0),
      }))
      .sort((a, b) => a.month.localeCompare(b.month));

    const sortedMonthsByProfit = [...monthlyProfit].sort((a, b) => b.net_profit - a.net_profit);
    const peakMonth = sortedMonthsByProfit[0] || null;
    const lowestMonth = sortedMonthsByProfit.length > 0
      ? sortedMonthsByProfit[sortedMonthsByProfit.length - 1]
      : null;

    // Seasonal aggregation
    const seasonOrder = ['Winter', 'Spring', 'Summer', 'Autumn'];
    const seasonMap = new Map();
    monthlyProfit.forEach((m) => {
      const prev = seasonMap.get(m.season) || {
        season: m.season,
        months_count: 0,
        total_invoices: 0,
        payments_count: 0,
        invoiced_net: 0,
        net_collected: 0,
        discounts: 0,
        refunds: 0,
        maintenance_expenses: 0,
        net_profit: 0,
      };
      prev.months_count += 1;
      prev.total_invoices += m.total_invoices;
      prev.payments_count += m.payments_count;
      prev.invoiced_net += m.invoiced_net;
      prev.net_collected += m.net_collected;
      prev.discounts += m.discounts;
      prev.refunds += m.refunds;
      prev.maintenance_expenses += m.maintenance_expenses || 0;
      prev.net_profit += m.net_profit;
      seasonMap.set(m.season, prev);
    });

    const seasonalProfit = Array.from(seasonMap.values()).sort(
      (a, b) => seasonOrder.indexOf(a.season) - seasonOrder.indexOf(b.season)
    );
    const sortedSeasonsByProfit = [...seasonalProfit].sort((a, b) => b.net_profit - a.net_profit);
    const peakSeason = sortedSeasonsByProfit[0] || null;
    const lowestSeason = sortedSeasonsByProfit.length > 0
      ? sortedSeasonsByProfit[sortedSeasonsByProfit.length - 1]
      : null;

    // 3. Cash collected by payment method
    const paymentMethodSql = `
      SELECT method, COUNT(*) AS transactions, COALESCE(SUM(amount), 0) AS net_amount
      FROM payments
      GROUP BY method
      ORDER BY net_amount DESC
    `;
    const paymentMethods = await query(paymentMethodSql);

    // 4. Room revenue by room type (invoiced)
    const roomTypeRevSql = `
      SELECT rt.name AS room_type,
             COALESCE(SUM(ii.quantity), 0) AS room_nights,
             COALESCE(SUM(ii.quantity * ii.unit_price), 0) AS revenue
      FROM invoice_items ii
      JOIN stays s ON s.stay_id = ii.stay_id
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      JOIN room_types rt ON rt.room_type_id = rm.room_type_id
      WHERE ii.item_type = 'room'
      GROUP BY rt.room_type_id, rt.name
      ORDER BY revenue DESC
    `;
    const roomTypeRevenue = await query(roomTypeRevSql);

    // 5. Most-booked rooms & occupancy
    const topRoomsSql = `
      SELECT rm.room_id,
             rm.room_number,
             rm.floor,
             rm.status,
             rt.name AS room_type,
             rt.base_price,
             COUNT(DISTINCT CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN res.reservation_id END) AS bookings_count,
             COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) ELSE 0 END), 0) AS booked_nights,
             COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) * rr.rate_per_night ELSE 0 END), 0) AS estimated_revenue,
             ROUND(LEAST(100, (COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) ELSE 0 END), 0) / 30) * 100), 1) AS occupancy_pct
      FROM rooms rm
      JOIN room_types rt ON rt.room_type_id = rm.room_type_id
      LEFT JOIN reservation_rooms rr ON rr.room_id = rm.room_id
      LEFT JOIN reservations res ON res.reservation_id = rr.reservation_id
      GROUP BY rm.room_id, rm.room_number, rm.floor, rm.status, rt.name, rt.base_price
      ORDER BY bookings_count DESC, booked_nights DESC, rm.room_number ASC
    `;
    const topRooms = await query(topRoomsSql);

    // 6. Room-type occupancy & booking demand
    const roomTypeOccSql = `
      SELECT rt.room_type_id,
             rt.name AS room_type,
             rt.base_price,
             COUNT(DISTINCT rm.room_id) AS total_rooms,
             COUNT(DISTINCT CASE WHEN rm.status = 'occupied' THEN rm.room_id END) AS currently_occupied,
             ROUND((COUNT(DISTINCT CASE WHEN rm.status = 'occupied' THEN rm.room_id END) / NULLIF(COUNT(DISTINCT rm.room_id), 0)) * 100, 1) AS current_occupancy_pct,
             COUNT(DISTINCT CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN res.reservation_id END) AS bookings_count,
             COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) ELSE 0 END), 0) AS booked_nights,
             ROUND(LEAST(100, (COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) ELSE 0 END), 0) / NULLIF(COUNT(DISTINCT rm.room_id) * 30, 0)) * 100), 1) AS historical_occupancy_pct,
             COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) * rr.rate_per_night ELSE 0 END), 0) AS revenue
      FROM room_types rt
      LEFT JOIN rooms rm ON rm.room_type_id = rt.room_type_id AND (rm.floor IS NULL OR rm.floor <> 5)
      LEFT JOIN reservation_rooms rr ON rr.room_id = rm.room_id
      LEFT JOIN reservations res ON res.reservation_id = rr.reservation_id
      GROUP BY rt.room_type_id, rt.name, rt.base_price
      ORDER BY bookings_count DESC, booked_nights DESC, rt.base_price DESC
    `;
    const roomTypeOccupancy = await query(roomTypeOccSql);

    // 7. Service revenue by category & top individual add-on services
    const serviceCatRevSql = `
      SELECT sv.category,
             COALESCE(SUM(ii.quantity), 0) AS units_sold,
             COALESCE(SUM(ii.quantity * ii.unit_price), 0) AS revenue
      FROM invoice_items ii
      JOIN service_orders so ON so.order_id = ii.order_id
      JOIN services sv ON sv.service_id = so.service_id
      WHERE ii.item_type = 'service'
      GROUP BY sv.category
      ORDER BY revenue DESC
    `;
    const serviceCategoryRevenue = await query(serviceCatRevSql);

    const topServicesSql = `
      SELECT sv.service_id,
             sv.name,
             sv.category,
             sv.price AS current_price,
             COUNT(CASE WHEN so.status <> 'cancelled' THEN so.order_id END) AS orders_count,
             COALESCE(SUM(CASE WHEN so.status <> 'cancelled' THEN so.quantity ELSE 0 END), 0) AS units_sold,
             COALESCE(SUM(CASE WHEN so.status <> 'cancelled' THEN so.quantity * so.unit_price ELSE 0 END), 0) AS revenue
      FROM services sv
      LEFT JOIN service_orders so ON so.service_id = sv.service_id
      GROUP BY sv.service_id, sv.name, sv.category, sv.price
      ORDER BY revenue DESC, units_sold DESC, sv.name ASC
    `;
    const topServices = await query(topServicesSql);

    // 8. Top revenue-generating staff
    const topStaffSql = `
      SELECT s.staff_id,
             CONCAT(s.first_name, ' ', s.last_name) AS full_name,
             s.username,
             r.role_name,
             s.is_active,
             COALESCE(pay.payments_processed, 0) AS payments_processed,
             COALESCE(pay.payments_count, 0) AS payments_count,
             COALESCE(bk.bookings_created, 0) AS bookings_created,
             COALESCE(bk.bookings_value, 0) AS bookings_value,
             COALESCE(inv.invoices_generated, 0) AS invoices_generated,
             COALESCE(inv.invoiced_total, 0) AS invoiced_total,
             COALESCE(ord.orders_taken, 0) AS orders_taken,
             COALESCE(ord.services_value, 0) AS services_value
      FROM staff s
      JOIN roles r ON r.role_id = s.role_id
      LEFT JOIN (
        SELECT processed_by,
               COUNT(*) AS payments_count,
               COALESCE(SUM(amount), 0) AS payments_processed
        FROM payments
        GROUP BY processed_by
      ) pay ON pay.processed_by = s.staff_id
      LEFT JOIN (
        SELECT res.created_by,
               COUNT(DISTINCT res.reservation_id) AS bookings_created,
               COALESCE(SUM(GREATEST(DATEDIFF(res.check_out_date, res.check_in_date), 1) * rr.rate_per_night), 0) AS bookings_value
        FROM reservations res
        LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
        WHERE res.created_by IS NOT NULL AND res.status NOT IN ('cancelled', 'no_show')
        GROUP BY res.created_by
      ) bk ON bk.created_by = s.staff_id
      LEFT JOIN (
        SELECT generated_by,
               COUNT(*) AS invoices_generated,
               COALESCE(SUM(total_amount), 0) AS invoiced_total
        FROM invoices
        GROUP BY generated_by
      ) inv ON inv.generated_by = s.staff_id
      LEFT JOIN (
        SELECT ordered_by,
               COUNT(*) AS orders_taken,
               COALESCE(SUM(quantity * unit_price), 0) AS services_value
        FROM service_orders
        WHERE status <> 'cancelled'
        GROUP BY ordered_by
      ) ord ON ord.ordered_by = s.staff_id
      ORDER BY payments_processed DESC, bookings_value DESC, invoiced_total DESC, s.staff_id ASC
    `;
    const topStaff = await query(topStaffSql);

    // 9. Booking channels performance
    const channelPerfSql = `
      SELECT res.source,
             COUNT(DISTINCT res.reservation_id) AS total_bookings,
             COUNT(DISTINCT CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN res.reservation_id END) AS active_bookings,
             COUNT(DISTINCT CASE WHEN res.status IN ('cancelled', 'no_show') THEN res.reservation_id END) AS cancelled_bookings,
             COALESCE(SUM(CASE WHEN res.status NOT IN ('cancelled', 'no_show') THEN COALESCE(rm_tot.room_total, 0) ELSE 0 END), 0) AS estimated_room_revenue,
             COALESCE(SUM(COALESCE(pay_tot.net_paid, 0)), 0) AS net_paid
      FROM reservations res
      LEFT JOIN (
        SELECT rr.reservation_id,
               SUM(GREATEST(DATEDIFF(r.check_out_date, r.check_in_date), 1) * rr.rate_per_night) AS room_total
        FROM reservation_rooms rr
        JOIN reservations r ON r.reservation_id = rr.reservation_id
        GROUP BY rr.reservation_id
      ) rm_tot ON rm_tot.reservation_id = res.reservation_id
      LEFT JOIN (
        SELECT reservation_id, COALESCE(SUM(amount), 0) AS net_paid
        FROM payments
        GROUP BY reservation_id
      ) pay_tot ON pay_tot.reservation_id = res.reservation_id
      GROUP BY res.source
      ORDER BY net_paid DESC, total_bookings DESC
    `;
    const channelPerformance = await query(channelPerfSql);

    // 10. ADR & RevPAR
    const kpiSql = `
      SELECT ROUND(SUM(ii.quantity * ii.unit_price) / NULLIF(SUM(ii.quantity), 0), 2) AS adr,
             ROUND(SUM(ii.quantity * ii.unit_price) / NULLIF((SELECT COUNT(*) FROM rooms WHERE (floor IS NULL OR floor <> 5)) * 30, 0), 2) AS revpar
      FROM invoice_items ii
      WHERE ii.item_type = 'room'
    `;
    const kpiRows = await query(kpiSql);

    // 11. Reservation source breakdown (kept for backwards compatibility)
    const sourceSql = `SELECT source, COUNT(*) AS count FROM reservations GROUP BY source`;
    const sources = await query(sourceSql);

    // 12. Average length of stay
    const avgStaySql = `
      SELECT ROUND(AVG(DATEDIFF(check_out_date, check_in_date)), 1) AS avg_nights,
             ROUND(AVG(DATEDIFF(check_in_date, DATE(created_at))), 1) AS avg_lead_days
      FROM reservations
      WHERE status IN ('confirmed', 'checked_in', 'checked_out')
    `;
    const avgStayRows = await query(avgStaySql);

    res.json({
      success: true,
      data: {
        adr: kpiRows[0]?.adr || 0,
        revpar: kpiRows[0]?.revpar || 0,
        avg_nights: avgStayRows[0]?.avg_nights || 0,
        avg_lead_days: avgStayRows[0]?.avg_lead_days || 0,
        monthlyRevenue,
        totalMaintenanceExpenses,
        monthlyProfit,
        peakMonth,
        lowestMonth,
        seasonalProfit,
        peakSeason,
        lowestSeason,
        paymentMethods,
        roomTypeRevenue,
        roomTypeOccupancy,
        topRooms,
        serviceCategoryRevenue,
        topServices,
        topStaff,
        channelPerformance,
        sources
      }
    });
  } catch (err) {
    next(err);
  }
}
