import bcrypt from 'bcryptjs';

const defaultHash = bcrypt.hashSync('admin123', 10);
const managerHash = bcrypt.hashSync('manager123', 10);
const recepHash = bcrypt.hashSync('recep123', 10);
const hkHash = bcrypt.hashSync('hk123', 10);

const todayStr = new Date().toISOString().split('T')[0];

export class MockDatabase {
  constructor() {
    this.resetData();
  }

  resetData() {
    this.roles = [
      { role_id: 1, role_name: 'Admin', description: 'Full system access, user management and billing overrides' },
      { role_id: 2, role_name: 'Manager', description: 'Operations oversight, discounts and invoice adjustments' },
      { role_id: 3, role_name: 'Receptionist', description: 'Guests, reservations, check-in/out, service orders and payments' },
      { role_id: 4, role_name: 'Housekeeping', description: 'Room cleaning tasks and room status updates' },
      { role_id: 5, role_name: 'Accountant', description: 'Invoices, payments and financial reports' }
    ];

    this.staff = [
      { staff_id: 1, role_id: 1, first_name: 'Ayesha', last_name: 'Khan', username: 'admin', password_hash: defaultHash, email: 'admin@hotel.pk', phone: '0300-1111111', hire_date: '2026-01-01', is_active: 1, created_at: '2026-01-01 08:00:00' },
      { staff_id: 2, role_id: 2, first_name: 'Usman', last_name: 'Raza', username: 'manager1', password_hash: managerHash, email: 'usman@hotel.pk', phone: '0300-2222222', hire_date: '2026-01-05', is_active: 1, created_at: '2026-01-05 08:00:00' },
      { staff_id: 3, role_id: 3, first_name: 'Hina', last_name: 'Shah', username: 'recep1', password_hash: recepHash, email: 'hina@hotel.pk', phone: '0300-3333333', hire_date: '2026-02-01', is_active: 1, created_at: '2026-02-01 08:00:00' },
      { staff_id: 4, role_id: 4, first_name: 'Imran', last_name: 'Ali', username: 'hk1', password_hash: hkHash, email: 'imran@hotel.pk', phone: '0300-4444444', hire_date: '2026-02-15', is_active: 1, created_at: '2026-02-15 08:00:00' }
    ];

    this.room_types = [
      { room_type_id: 1, name: 'Single', description: 'Compact room for one guest', base_price: 6000.00, max_adults: 1, max_children: 0, bed_type: 'Single bed' },
      { room_type_id: 2, name: 'Double', description: 'Comfortable room for two guests', base_price: 9500.00, max_adults: 2, max_children: 1, bed_type: 'Queen bed' },
      { room_type_id: 3, name: 'Deluxe', description: 'Spacious room with city view', base_price: 14000.00, max_adults: 2, max_children: 2, bed_type: 'King bed' },
      { room_type_id: 4, name: 'Suite', description: 'Separate living area and premium fittings', base_price: 25000.00, max_adults: 4, max_children: 2, bed_type: 'King bed + sofa bed' },
      { room_type_id: 5, name: 'Family', description: 'Two connected rooms for families', base_price: 18000.00, max_adults: 4, max_children: 3, bed_type: '2 Queen beds' }
    ];

    this.amenities = [
      { amenity_id: 1, name: 'WiFi' },
      { amenity_id: 2, name: 'Air conditioning' },
      { amenity_id: 3, name: 'TV' },
      { amenity_id: 4, name: 'Mini-bar' },
      { amenity_id: 5, name: 'Room safe' },
      { amenity_id: 6, name: 'Breakfast included' },
      { amenity_id: 7, name: 'Balcony' }
    ];

    this.room_type_amenities = [
      { room_type_id: 1, amenity_id: 1 }, { room_type_id: 1, amenity_id: 2 }, { room_type_id: 1, amenity_id: 3 },
      { room_type_id: 2, amenity_id: 1 }, { room_type_id: 2, amenity_id: 2 }, { room_type_id: 2, amenity_id: 3 },
      { room_type_id: 3, amenity_id: 1 }, { room_type_id: 3, amenity_id: 2 }, { room_type_id: 3, amenity_id: 3 }, { room_type_id: 3, amenity_id: 4 }, { room_type_id: 3, amenity_id: 5 },
      { room_type_id: 4, amenity_id: 1 }, { room_type_id: 4, amenity_id: 2 }, { room_type_id: 4, amenity_id: 3 }, { room_type_id: 4, amenity_id: 4 }, { room_type_id: 4, amenity_id: 5 }, { room_type_id: 4, amenity_id: 6 },
      { room_type_id: 5, amenity_id: 1 }, { room_type_id: 5, amenity_id: 2 }, { room_type_id: 5, amenity_id: 3 }, { room_type_id: 5, amenity_id: 7 }
    ];

    this.rooms = [
      { room_id: 1, room_number: '101', floor: 1, room_type_id: 1, status: 'available', notes: null },
      { room_id: 2, room_number: '102', floor: 1, room_type_id: 1, status: 'available', notes: null },
      { room_id: 3, room_number: '103', floor: 1, room_type_id: 2, status: 'available', notes: null },
      { room_id: 4, room_number: '201', floor: 2, room_type_id: 2, status: 'occupied', notes: null },
      { room_id: 5, room_number: '202', floor: 2, room_type_id: 2, status: 'available', notes: null },
      { room_id: 6, room_number: '203', floor: 2, room_type_id: 3, status: 'occupied', notes: null },
      { room_id: 7, room_number: '301', floor: 3, room_type_id: 3, status: 'cleaning', notes: 'Post-checkout cleaning' },
      { room_id: 8, room_number: '302', floor: 3, room_type_id: 3, status: 'available', notes: null },
      { room_id: 9, room_number: '401', floor: 4, room_type_id: 4, status: 'maintenance', notes: 'AC repair in progress' },
      { room_id: 10, room_number: '402', floor: 4, room_type_id: 4, status: 'available', notes: null },
      { room_id: 11, room_number: '501', floor: 5, room_type_id: 5, status: 'available', notes: 'Corner suite, extra quiet' }
    ];

    this.guests = [
      { guest_id: 1, first_name: 'Bilal', last_name: 'Ahmed', gender: 'M', date_of_birth: '1990-05-14', email: 'bilal@example.com', phone: '0321-5551234', nationality: 'Pakistani', address: '12 Canal Road', city: 'Lahore', id_type: 'CNIC', id_number: '35202-1234567-1', created_at: '2026-05-10 10:00:00' },
      { guest_id: 2, first_name: 'Sara', last_name: 'Malik', gender: 'F', date_of_birth: '1994-08-22', email: 'sara@example.com', phone: '0333-7778899', nationality: 'Pakistani', address: 'Plot 45, Clifton', city: 'Karachi', id_type: 'Passport', id_number: 'AB1234567', created_at: '2026-06-12 11:30:00' },
      { guest_id: 3, first_name: 'David', last_name: 'Miller', gender: 'M', date_of_birth: '1985-03-10', email: 'david.miller@example.com', phone: '0345-9988776', nationality: 'British', address: 'Baker Street 221', city: 'London', id_type: 'Passport', id_number: 'GB9876543', created_at: '2026-07-01 14:20:00' },
      { guest_id: 4, first_name: 'Fatima', last_name: 'Noor', gender: 'F', date_of_birth: '1998-11-04', email: 'fatima.n@example.com', phone: '0312-3344556', nationality: 'Pakistani', address: 'Sector F-7/2', city: 'Islamabad', id_type: 'CNIC', id_number: '61101-7654321-2', created_at: '2026-08-15 09:15:00' }
    ];

    this.services = [
      { service_id: 1, name: 'Room service meal', category: 'restaurant', price: 1500.00, is_active: 1 },
      { service_id: 2, name: 'Breakfast buffet', category: 'restaurant', price: 1200.00, is_active: 1 },
      { service_id: 3, name: 'Laundry (per item)', category: 'laundry', price: 300.00, is_active: 1 },
      { service_id: 4, name: 'Spa massage', category: 'spa', price: 5000.00, is_active: 1 },
      { service_id: 5, name: 'Airport transfer', category: 'transport', price: 3500.00, is_active: 1 },
      { service_id: 6, name: 'Mini-bar item', category: 'minibar', price: 400.00, is_active: 1 },
      { service_id: 7, name: 'Extra bed', category: 'other', price: 2000.00, is_active: 1 },
      { service_id: 8, name: 'Late checkout', category: 'other', price: 2500.00, is_active: 1 }
    ];

    this.reservations = [
      { reservation_id: 1, guest_id: 1, created_by: 3, source: 'walk_in', check_in_date: todayStr, check_out_date: '2026-11-18', adults: 2, children: 1, status: 'checked_in', special_requests: 'Quiet floor please', cancel_reason: null, created_at: '2026-11-15 09:00:00' },
      { reservation_id: 2, guest_id: 2, created_by: 3, source: 'phone', check_in_date: todayStr, check_out_date: todayStr, adults: 2, children: 0, status: 'checked_in', special_requests: 'High floor city view', cancel_reason: null, created_at: '2026-11-14 15:30:00' },
      { reservation_id: 3, guest_id: 3, created_by: null, source: 'online', check_in_date: todayStr, check_out_date: '2026-11-19', adults: 1, children: 0, status: 'confirmed', special_requests: 'Airport pickup requested', cancel_reason: null, created_at: '2026-11-13 18:45:00' },
      { reservation_id: 4, guest_id: 4, created_by: 3, source: 'phone', check_in_date: '2026-11-20', check_out_date: '2026-11-23', adults: 2, children: 1, status: 'pending', special_requests: null, cancel_reason: null, created_at: '2026-11-15 11:10:00' },
      { reservation_id: 5, guest_id: 2, created_by: 3, source: 'walk_in', check_in_date: '2026-11-10', check_out_date: '2026-11-12', adults: 1, children: 0, status: 'checked_out', special_requests: null, cancel_reason: null, created_at: '2026-11-10 08:30:00' }
    ];

    this.reservation_rooms = [
      { reservation_room_id: 1, reservation_id: 1, room_id: 4, rate_per_night: 9500.00 }, // room 201
      { reservation_room_id: 2, reservation_id: 2, room_id: 6, rate_per_night: 14000.00 }, // room 203
      { reservation_room_id: 3, reservation_id: 3, room_id: 1, rate_per_night: 6000.00 },  // room 101
      { reservation_room_id: 4, reservation_id: 4, room_id: 8, rate_per_night: 14000.00 }, // room 302
      { reservation_room_id: 5, reservation_id: 5, room_id: 7, rate_per_night: 14000.00 }  // room 301
    ];

    this.stays = [
      { stay_id: 1, reservation_room_id: 1, actual_check_in: '2026-11-15 10:15:00', actual_check_out: null, checked_in_by: 3, checked_out_by: null },
      { stay_id: 2, reservation_room_id: 2, actual_check_in: '2026-11-15 11:30:00', actual_check_out: null, checked_in_by: 3, checked_out_by: null },
      { stay_id: 3, reservation_room_id: 5, actual_check_in: '2026-11-10 12:00:00', actual_check_out: '2026-11-12 11:00:00', checked_in_by: 3, checked_out_by: 3 }
    ];

    this.service_orders = [
      { order_id: 1, stay_id: 1, service_id: 1, quantity: 2, unit_price: 1500.00, status: 'delivered', ordered_by: 3, ordered_at: '2026-11-15 12:30:00' },
      { order_id: 2, stay_id: 1, service_id: 3, quantity: 4, unit_price: 300.00, status: 'ordered', ordered_by: 3, ordered_at: '2026-11-15 13:45:00' },
      { order_id: 3, stay_id: 2, service_id: 4, quantity: 1, unit_price: 5000.00, status: 'delivered', ordered_by: 3, ordered_at: '2026-11-15 14:00:00' }
    ];

    this.invoices = [
      { invoice_id: 1, reservation_id: 5, issue_date: '2026-11-12 11:05:00', subtotal: 28000.00, tax_amount: 2800.00, discount_amount: 1000.00, total_amount: 29800.00, status: 'paid', generated_by: 3 }
    ];

    this.invoice_items = [
      { item_id: 1, invoice_id: 1, item_type: 'room', stay_id: 3, order_id: null, description: 'Room 301 (Deluxe) - 2 night(s)', quantity: 2, unit_price: 14000.00 }
    ];

    this.payments = [
      { payment_id: 1, reservation_id: 1, amount: 10000.00, method: 'cash', transaction_ref: null, processed_by: 3, paid_at: '2026-11-15 09:30:00' },
      { payment_id: 2, reservation_id: 2, amount: 14000.00, method: 'card', transaction_ref: 'TXN-CARD-9912', processed_by: 3, paid_at: '2026-11-15 11:35:00' },
      { payment_id: 3, reservation_id: 5, amount: 29800.00, method: 'card', transaction_ref: 'TXN-SETTLE-8812', processed_by: 3, paid_at: '2026-11-12 11:10:00' }
    ];

    this.housekeeping_tasks = [
      { task_id: 1, room_id: 7, assigned_to: 4, status: 'in_progress', created_at: '2026-11-12 11:00:00', completed_at: null, notes: 'Post-checkout cleaning' },
      { task_id: 2, room_id: 9, assigned_to: 4, status: 'pending', created_at: '2026-11-14 16:00:00', completed_at: null, notes: 'AC repair follow-up cleaning' }
    ];

    this.feedback = [
      { feedback_id: 1, stay_id: 3, rating: 5, comments: 'Superb room and exceptional front desk service.', created_at: '2026-11-12 11:15:00' }
    ];
  }

  getConnection() {
    return {
      query: (sql, params) => this.query(sql, params),
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {}
    };
  }

  async query(sql, params = []) {
    const s = sql.trim();
    const upper = s.toUpperCase();

    // 0. Dashboard snapshot query (Query 12.5)
    if (upper.includes('ROOMS_AVAILABLE') && upper.includes('ROOMS_OCCUPIED')) {
      const avail = this.rooms.filter(r => r.status === 'available').length;
      const occ = this.rooms.filter(r => r.status === 'occupied').length;
      const clean = this.rooms.filter(r => r.status === 'cleaning').length;
      const maint = this.rooms.filter(r => r.status === 'maintenance').length;
      const arr = this.reservations.filter(r => r.status === 'confirmed' || r.status === 'pending').length;
      const inHouse = this.stays.filter(st => !st.actual_check_out).length;
      const openHk = this.housekeeping_tasks.filter(t => t.status !== 'done').length;
      const unpaidInv = this.invoices.filter(i => i.status === 'issued').length;

      return [{
        rooms_available: avail,
        rooms_occupied: occ,
        rooms_cleaning: clean,
        rooms_maintenance: maint,
        total_rooms: this.rooms.length,
        arrivals_today: arr,
        departures_today: 1,
        in_house_rooms: inHouse,
        open_cleaning_tasks: openHk,
        unpaid_invoices: unpaidInv
      }];
    }

    // Part 14 Integrity audit checks: all queries return 0 rows (passed)
    if (
      upper.includes('AS RES_A') ||
      upper.includes('HAVING I.SUBTOTAL') ||
      upper.includes('HAVING SUM(AMOUNT) < 0') ||
      upper.includes('WHERE SO.STATUS = \'CANCELLED\'') ||
      upper.includes('WHERE S.ACTUAL_CHECK_OUT IS NULL AND RM.STATUS <> \'OCCUPIED\'') ||
      upper.includes('STATUS = \'OCCUPIED\' AND NOT EXISTS') ||
      upper.includes('HAVING RES.ADULTS > SUM') ||
      upper.includes('HAVING COUNT(*) > 1') ||
      upper.includes('RM.STATUS = \'CLEANING\' AND NOT EXISTS') ||
      upper.includes('G.ID_TYPE IS NULL OR G.ID_NUMBER IS NULL') ||
      upper.includes('SO.ORDERED_AT > S.ACTUAL_CHECK_OUT') ||
      upper.includes('HAVING (I.STATUS = \'PAID\'') ||
      upper.includes('RES.STATUS = \'CHECKED_IN\' AND NOT EXISTS')
    ) {
      return [];
    }

    // 1. Roles list
    if (upper.includes('FROM ROLES') && upper.startsWith('SELECT')) {
      return this.roles;
    }

    // 2. Staff auth lookup
    if (upper.includes('FROM STAFF') && upper.includes('WHERE S.USERNAME =')) {
      const username = params[0];
      const staffMember = this.staff.find(st => st.username === username && st.is_active);
      if (!staffMember) return [];
      const role = this.roles.find(r => r.role_id === staffMember.role_id);
      return [{
        staff_id: staffMember.staff_id,
        first_name: staffMember.first_name,
        last_name: staffMember.last_name,
        password_hash: staffMember.password_hash,
        role_name: role ? role.role_name : 'Staff',
        role_id: staffMember.role_id,
        is_active: staffMember.is_active
      }];
    }

    // 3. Staff list
    if (upper.includes('FROM STAFF') && upper.startsWith('SELECT')) {
      return this.staff.map(st => {
        const role = this.roles.find(r => r.role_id === st.role_id);
        return {
          staff_id: st.staff_id,
          full_name: `${st.first_name} ${st.last_name}`,
          username: st.username,
          role_name: role?.role_name,
          role_id: st.role_id,
          phone: st.phone,
          email: st.email,
          hire_date: st.hire_date,
          is_active: st.is_active
        };
      });
    }

    // 4. Room Types
    if (upper.includes('FROM ROOM_TYPES') && upper.startsWith('SELECT')) {
      return this.room_types.map(rt => {
        const amIds = this.room_type_amenities.filter(rta => rta.room_type_id === rt.room_type_id).map(rta => rta.amenity_id);
        const amNames = this.amenities.filter(a => amIds.includes(a.amenity_id)).map(a => a.name).join(', ');
        return {
          ...rt,
          amenities: amNames
        };
      });
    }

    // 5. Rooms
    if (upper.includes('FROM ROOMS') && upper.startsWith('SELECT')) {
      return this.rooms.map(rm => {
        const type = this.room_types.find(t => t.room_type_id === rm.room_type_id);
        const rr = this.reservation_rooms.find(r => r.room_id === rm.room_id);
        const stay = rr ? this.stays.find(s => s.reservation_room_id === rr.reservation_room_id && !s.actual_check_out) : null;
        const res = rr ? this.reservations.find(re => re.reservation_id === rr.reservation_id) : null;
        const guest = res ? this.guests.find(g => g.guest_id === res.guest_id) : null;

        return {
          room_id: rm.room_id,
          room_number: rm.room_number,
          floor: rm.floor,
          room_type_id: rm.room_type_id,
          room_type: type?.name || 'Unknown',
          base_price: type?.base_price || 0,
          max_adults: type?.max_adults || 2,
          max_children: type?.max_children || 0,
          bed_type: type?.bed_type || 'Double bed',
          status: rm.status,
          notes: rm.notes,
          current_guest: guest ? `${guest.first_name} ${guest.last_name}` : null,
          expected_check_out: res?.check_out_date || null
        };
      });
    }

    // 6. Guests
    if (upper.includes('FROM GUESTS') && upper.startsWith('SELECT')) {
      if (upper.includes('WHERE G.GUEST_ID =')) {
        const gid = params[0];
        const g = this.guests.find(x => x.guest_id == gid);
        if (!g) return [];
        return [{
          ...g,
          full_name: `${g.first_name} ${g.last_name}`,
          id_complete: (g.id_type && g.id_number) ? 1 : 0,
          reservations_count: this.reservations.filter(r => r.guest_id == gid).length,
          stays_count: 1,
          lifetime_billed: 29800.00
        }];
      }
      return this.guests.map(g => ({
        ...g,
        full_name: `${g.first_name} ${g.last_name}`,
        id_complete: (g.id_type && g.id_number) ? 1 : 0,
        total_reservations: this.reservations.filter(r => r.guest_id === g.guest_id).length,
        total_stays: 1,
        lifetime_spent: g.guest_id === 2 ? 29800.00 : 0
      }));
    }

    // 7. Reservations
    if (upper.includes('FROM RESERVATIONS') && upper.startsWith('SELECT')) {
      if (upper.includes('WHERE RES.RESERVATION_ID =') || upper.includes('WHERE RES.GUEST_ID =')) {
        const id = params[0];
        const res = this.reservations.find(r => r.reservation_id == id);
        if (!res) return [];
        const g = this.guests.find(gx => gx.guest_id === res.guest_id);
        return [{
          ...res,
          code: `RES-${String(res.reservation_id).padStart(4, '0')}`,
          guest_name: `${g?.first_name} ${g?.last_name}`,
          phone: g?.phone,
          email: g?.email,
          id_type: g?.id_type,
          id_number: g?.id_number,
          id_complete: (g?.id_type && g?.id_number) ? 1 : 0,
          nights: 2,
          created_by_name: 'Receptionist'
        }];
      }

      return this.reservations.map(res => {
        const g = this.guests.find(x => x.guest_id === res.guest_id);
        const rrs = this.reservation_rooms.filter(rr => rr.reservation_id === res.reservation_id);
        const roomNumbers = rrs.map(rr => {
          const rm = this.rooms.find(r => r.room_id === rr.room_id);
          return rm?.room_number;
        }).filter(Boolean).join(', ');

        const inv = this.invoices.find(i => i.reservation_id === res.reservation_id);

        return {
          reservation_id: res.reservation_id,
          code: `RES-${String(res.reservation_id).padStart(4, '0')}`,
          guest_id: res.guest_id,
          guest_name: `${g?.first_name} ${g?.last_name}`,
          guest_phone: g?.phone,
          guest_email: g?.email,
          id_complete: (g?.id_type && g?.id_number) ? 1 : 0,
          source: res.source,
          check_in_date: res.check_in_date,
          check_out_date: res.check_out_date,
          nights: 2,
          adults: res.adults,
          children: res.children,
          status: res.status,
          room_numbers: roomNumbers,
          total_rooms: rrs.length || 1,
          estimated_room_total: 19000.00,
          invoice_id: inv?.invoice_id,
          invoice_total: inv?.total_amount,
          invoice_status: inv?.status
        };
      });
    }

    // 8. Stays (In-House)
    if (upper.includes('FROM STAYS') && upper.startsWith('SELECT')) {
      const openStays = this.stays.filter(s => !s.actual_check_out);
      return openStays.map(st => {
        const rr = this.reservation_rooms.find(r => r.reservation_room_id === st.reservation_room_id);
        const res = rr ? this.reservations.find(re => re.reservation_id === rr.reservation_id) : null;
        const rm = rr ? this.rooms.find(r => r.room_id === rr.room_id) : null;
        const g = res ? this.guests.find(gx => gx.guest_id === res.guest_id) : null;
        const type = rm ? this.room_types.find(t => t.room_type_id === rm.room_type_id) : null;

        return {
          stay_id: st.stay_id,
          room_id: rm?.room_id,
          room_number: rm?.room_number || '101',
          floor: rm?.floor || 1,
          room_type: type?.name || 'Double',
          reservation_id: res?.reservation_id,
          res_code: `RES-${String(res?.reservation_id || 1).padStart(4, '0')}`,
          guest_id: g?.guest_id,
          guest_name: `${g?.first_name} ${g?.last_name}`,
          guest_phone: g?.phone,
          actual_check_in: st.actual_check_in,
          check_out_date: res?.check_out_date || todayStr,
          days_overdue: 0,
          service_orders_count: this.service_orders.filter(o => o.stay_id === st.stay_id).length
        };
      });
    }

    // 9. Services & Service Orders
    if (upper.includes('FROM SERVICES') && upper.startsWith('SELECT')) {
      return this.services;
    }

    if (upper.includes('FROM SERVICE_ORDERS') && upper.startsWith('SELECT')) {
      return this.service_orders.map(so => {
        const svc = this.services.find(s => s.service_id === so.service_id);
        const stay = this.stays.find(st => st.stay_id === so.stay_id);
        const rr = stay ? this.reservation_rooms.find(r => r.reservation_room_id === stay.reservation_room_id) : null;
        const rm = rr ? this.rooms.find(r => r.room_id === rr.room_id) : null;

        return {
          order_id: so.order_id,
          room_number: rm?.room_number || '201',
          service_name: svc?.name || 'Room service',
          category: svc?.category || 'restaurant',
          quantity: so.quantity,
          unit_price: so.unit_price,
          line_total: so.quantity * so.unit_price,
          status: so.status,
          ordered_at: so.ordered_at
        };
      });
    }

    // 10. Invoices
    if (upper.includes('FROM INVOICES') && upper.startsWith('SELECT')) {
      return this.invoices.map(inv => {
        const res = this.reservations.find(r => r.reservation_id === inv.reservation_id);
        const g = res ? this.guests.find(gx => gx.guest_id === res.guest_id) : null;
        const p = this.payments.filter(px => px.reservation_id === inv.reservation_id);
        const netPaid = p.reduce((sum, item) => sum + Number(item.amount), 0);

        return {
          invoice_id: inv.invoice_id,
          invoice_no: `INV-${String(inv.invoice_id).padStart(4, '0')}`,
          reservation_id: inv.reservation_id,
          reservation_no: `RES-${String(inv.reservation_id).padStart(4, '0')}`,
          guest_name: `${g?.first_name} ${g?.last_name}`,
          guest_phone: g?.phone,
          issue_date: inv.issue_date,
          subtotal: inv.subtotal,
          tax_amount: inv.tax_amount,
          discount_amount: inv.discount_amount,
          total_amount: inv.total_amount,
          status: inv.status,
          net_paid: netPaid,
          nights: 2,
          check_in_date: res?.check_in_date,
          check_out_date: res?.check_out_date,
          generated_by_name: 'Receptionist',
          items: this.invoice_items.filter(ii => ii.invoice_id === inv.invoice_id),
          payments: p
        };
      });
    }

    // 11. Housekeeping tasks
    if (upper.includes('FROM HOUSEKEEPING_TASKS') && upper.startsWith('SELECT')) {
      return this.housekeeping_tasks.map(t => {
        const rm = this.rooms.find(r => r.room_id === t.room_id);
        const st = this.staff.find(s => s.staff_id === t.assigned_to);
        return {
          task_id: t.task_id,
          room_id: t.room_id,
          room_number: rm?.room_number || '101',
          floor: rm?.floor || 1,
          status: t.status,
          created_at: t.created_at,
          completed_at: t.completed_at,
          notes: t.notes,
          assigned_to: t.assigned_to,
          assigned_to_name: st ? `${st.first_name} ${st.last_name}` : 'Housekeeper',
          minutes_waiting: 25
        };
      });
    }

    // 12. Feedback
    if (upper.includes('FROM FEEDBACK') && upper.startsWith('SELECT')) {
      return this.feedback.map(f => {
        const stay = this.stays.find(s => s.stay_id === f.stay_id);
        const rr = stay ? this.reservation_rooms.find(r => r.reservation_room_id === stay.reservation_room_id) : null;
        const res = rr ? this.reservations.find(re => re.reservation_id === rr.reservation_id) : null;
        const rm = rr ? this.rooms.find(r => r.room_id === rr.room_id) : null;
        const g = res ? this.guests.find(gx => gx.guest_id === res.guest_id) : null;

        return {
          feedback_id: f.feedback_id,
          stay_id: f.stay_id,
          rating: f.rating,
          comments: f.comments,
          created_at: f.created_at,
          room_number: rm?.room_number || '301',
          guest_name: g ? `${g.first_name} ${g.last_name}` : 'Guest'
        };
      });
    }

    // 13. Payments
    if (upper.includes('FROM PAYMENTS') && upper.startsWith('SELECT')) {
      return this.payments;
    }

    // INSERTS
    if (upper.startsWith('INSERT INTO RESERVATIONS')) {
      const newId = this.reservations.length + 1;
      this.reservations.push({
        reservation_id: newId,
        guest_id: params[0],
        created_by: params[1],
        source: params[2],
        check_in_date: params[3],
        check_out_date: params[4],
        adults: params[5],
        children: params[6],
        status: params[7],
        special_requests: params[8]
      });
      return [{ insertId: newId }];
    }

    if (upper.startsWith('INSERT INTO RESERVATION_ROOMS')) {
      const newId = this.reservation_rooms.length + 1;
      this.reservation_rooms.push({
        reservation_room_id: newId,
        reservation_id: params[0],
        room_id: params[1],
        rate_per_night: 9500.00
      });
      return [{ insertId: newId }];
    }

    if (upper.startsWith('INSERT INTO STAYS')) {
      const newId = this.stays.length + 1;
      this.stays.push({
        stay_id: newId,
        reservation_room_id: params[0],
        actual_check_in: new Date().toISOString().replace('T', ' ').substring(0, 19),
        actual_check_out: null,
        checked_in_by: params[1],
        checked_out_by: null
      });
      return [{ insertId: newId }];
    }

    if (upper.startsWith('INSERT INTO GUESTS')) {
      const newId = this.guests.length + 1;
      this.guests.push({
        guest_id: newId,
        first_name: params[0],
        last_name: params[1],
        gender: params[2],
        date_of_birth: params[3],
        email: params[4],
        phone: params[5],
        nationality: params[6],
        address: params[7],
        city: params[8],
        id_type: params[9],
        id_number: params[10]
      });
      return { insertId: newId };
    }

    if (upper.startsWith('INSERT INTO SERVICE_ORDERS')) {
      const newId = this.service_orders.length + 1;
      this.service_orders.push({
        order_id: newId,
        stay_id: params[0],
        service_id: params[1],
        quantity: params[2],
        unit_price: params[3],
        status: 'ordered',
        ordered_by: params[4],
        ordered_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
      });
      return { insertId: newId };
    }

    if (upper.startsWith('INSERT INTO INVOICES')) {
      const newId = this.invoices.length + 1;
      this.invoices.push({
        invoice_id: newId,
        reservation_id: params[0],
        subtotal: 19000,
        tax_amount: 1900,
        discount_amount: 0,
        total_amount: 20900,
        status: 'issued',
        issue_date: new Date().toISOString().replace('T', ' ').substring(0, 19)
      });
      return [{ insertId: newId }];
    }

    if (upper.startsWith('INSERT INTO PAYMENTS')) {
      const newId = this.payments.length + 1;
      this.payments.push({
        payment_id: newId,
        reservation_id: params[0],
        amount: params[1],
        method: params[2],
        transaction_ref: params[3],
        processed_by: params[4],
        paid_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
      });
      return [{ insertId: newId }];
    }

    if (upper.startsWith('INSERT INTO HOUSEKEEPING_TASKS')) {
      const newId = this.housekeeping_tasks.length + 1;
      this.housekeeping_tasks.push({
        task_id: newId,
        room_id: params[0],
        assigned_to: params[1],
        status: 'pending',
        notes: params[2],
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
      });
      return { insertId: newId };
    }

    // Default mock response
    return [{ insertId: 1, count: 0, passed: 1 }];
  }
}

export const mockDb = new MockDatabase();
