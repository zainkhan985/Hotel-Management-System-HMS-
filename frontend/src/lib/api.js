const API_BASE = '/api';

export async function apiFetch(endpoint, options = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('hms_token') : null;

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  try {
    let res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers
    });

    if (res.status === 401 && token && typeof window !== 'undefined') {
      localStorage.removeItem('hms_token');
      const retryHeaders = { ...headers };
      delete retryHeaders.Authorization;
      res = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: retryHeaders
      });
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const error = new Error(data.error || `HTTP error ${res.status}`);
      error.status = res.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    console.error(`API Error on [${options.method || 'GET'}] ${endpoint}:`, err.message);
    throw err;
  }
}

export const api = {
  // Auth
  login: (username, password) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  getMe: () => apiFetch('/auth/me'),
  getRoles: () => apiFetch('/auth/roles'),

  // Dashboard & Analytics
  getDashboard: () => apiFetch('/dashboard/summary'),
  getAnalytics: () => apiFetch('/analytics'),

  // Rooms
  getRooms: (params = '') => apiFetch(`/rooms${params ? `?${params}` : ''}`),
  getRoomTypes: () => apiFetch('/rooms/types'),
  getAmenities: () => apiFetch('/rooms/amenities'),
  updateRoomStatus: (id, status, notes) => apiFetch(`/rooms/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, notes }) }),
  createRoom: (data) => apiFetch('/rooms', { method: 'POST', body: JSON.stringify(data) }),

  // Guests
  getGuests: (params = '') => apiFetch(`/guests${params ? `?${params}` : ''}`),
  getGuest: (id) => apiFetch(`/guests/${id}`),
  createGuest: (data) => apiFetch('/guests', { method: 'POST', body: JSON.stringify(data) }),
  updateGuest: (id, data) => apiFetch(`/guests/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Reservations
  checkAvailability: (checkIn, checkOut, roomTypeId) =>
    apiFetch(`/reservations/availability?checkIn=${checkIn}&checkOut=${checkOut}${roomTypeId ? `&roomTypeId=${roomTypeId}` : ''}`),
  getReservations: (params = '') => apiFetch(`/reservations${params ? `?${params}` : ''}`),
  getReservation: (id) => apiFetch(`/reservations/${id}`),
  createReservation: (data) => apiFetch('/reservations', { method: 'POST', body: JSON.stringify(data) }),
  resendReservationEmail: (id) => apiFetch(`/reservations/${id}/resend-email`, { method: 'POST' }),
  confirmReservation: (id) => apiFetch(`/reservations/${id}/confirm`, { method: 'PUT' }),
  cancelReservation: (id, cancel_reason) => apiFetch(`/reservations/${id}/cancel`, { method: 'PUT', body: JSON.stringify({ cancel_reason }) }),

  // Stays (Check-In / Out)
  getInHouseStays: () => apiFetch('/stays/in-house'),
  checkIn: (reservation_id, room_ids) => apiFetch('/stays/check-in', { method: 'POST', body: JSON.stringify({ reservation_id, room_ids }) }),
  checkOut: (reservation_id, stay_ids, waive_late_fee = false) =>
    apiFetch('/stays/check-out', { method: 'POST', body: JSON.stringify({ reservation_id, stay_ids, waive_late_fee }) }),
  processOverdueStays: () => apiFetch('/stays/process-overdue', { method: 'POST' }),

  // Services
  getServices: (params = '') => apiFetch(`/services${params ? `?${params}` : ''}`),
  createService: (data) => apiFetch('/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id, data) => apiFetch(`/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  getServiceQueue: (status = '') => apiFetch(`/services/queue${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  placeOrder: (data) => apiFetch('/services/orders', { method: 'POST', body: JSON.stringify(data) }),
  updateOrderStatus: (id, status, quantity, cancel_reason) =>
    apiFetch(`/services/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, quantity, cancel_reason }) }),

  // Invoices, Penalties & Billing
  getInvoices: (params = '') => apiFetch(`/invoices${params ? `?${params}` : ''}`),
  getInvoice: (id) => apiFetch(`/invoices/${id}`),
  generateInvoice: (data) => apiFetch('/invoices/generate', { method: 'POST', body: JSON.stringify(data) }),
  applyDiscount: (id, discount_amount) => apiFetch(`/invoices/${id}/discount`, { method: 'PUT', body: JSON.stringify({ discount_amount }) }),
  getPenalties: (reservationId) => apiFetch(`/invoices/penalties/${reservationId}`),
  createPenalty: (data) => apiFetch('/invoices/penalties', { method: 'POST', body: JSON.stringify(data) }),
  waivePenalty: (id, waive_reason) => apiFetch(`/invoices/penalties/${id}/waive`, { method: 'PUT', body: JSON.stringify({ waive_reason }) }),

  // Payments
  processPayment: (data) => apiFetch('/payments', { method: 'POST', body: JSON.stringify(data) }),
  processRefund: (data) => apiFetch('/payments/refund', { method: 'POST', body: JSON.stringify(data) }),
  getPaymentsByReservation: (resId) => apiFetch(`/payments/reservation/${resId}`),

  // Housekeeping
  getHousekeepingTasks: (params = '') => apiFetch(`/housekeeping/tasks${params ? `?${params}` : ''}`),
  createHousekeepingTask: (data) => apiFetch('/housekeeping/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateHousekeepingTask: (id, data) => apiFetch(`/housekeeping/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Feedback
  getFeedback: () => apiFetch('/feedback'),
  submitFeedback: (data) => apiFetch('/feedback', { method: 'POST', body: JSON.stringify(data) }),

  // Staff
  getStaff: () => apiFetch('/staff'),
  getStaffHeadcount: () => apiFetch('/staff/headcount'),
  createStaff: (data) => apiFetch('/staff', { method: 'POST', body: JSON.stringify(data) }),
  updateStaff: (id, data) => apiFetch(`/staff/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleStaffStatus: (id, is_active) => apiFetch(`/staff/${id}/status`, { method: 'PUT', body: JSON.stringify({ is_active }) }),
  deleteStaff: (id) => apiFetch(`/staff/${id}`, { method: 'DELETE' }),

  // System & Integrity
  getSystemHealth: () => apiFetch('/system/health'),
  runIntegrityChecks: () => apiFetch('/system/checks')
};
