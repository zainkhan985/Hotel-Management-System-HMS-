CREATE TABLE rooms (
  room_id       INT          NOT NULL AUTO_INCREMENT,
  room_number   VARCHAR(10)  NOT NULL,
  floor         TINYINT      NULL DEFAULT NULL,
  room_type_id  INT          NOT NULL,
  status        ENUM('available','occupied','cleaning','maintenance') NOT NULL DEFAULT 'available',
  notes         VARCHAR(255) NULL DEFAULT NULL,
  CONSTRAINT pk_rooms PRIMARY KEY (room_id),
  CONSTRAINT uq_rooms_number UNIQUE (room_number),
  CONSTRAINT fk_rooms_type FOREIGN KEY (room_type_id)
    REFERENCES room_types (room_type_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  INDEX idx_rooms_status (status)
) ENGINE=InnoDB;

CREATE TABLE amenities (
  amenity_id  INT          NOT NULL AUTO_INCREMENT,
  name        VARCHAR(50)  NOT NULL,
  CONSTRAINT pk_amenities PRIMARY KEY (amenity_id),
  CONSTRAINT uq_amenities_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE room_type_amenities (
  room_type_id  INT  NOT NULL,
  amenity_id    INT  NOT NULL,
  CONSTRAINT pk_room_type_amenities PRIMARY KEY (room_type_id, amenity_id),
  CONSTRAINT fk_rta_room_type FOREIGN KEY (room_type_id)
    REFERENCES room_types (room_type_id) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT fk_rta_amenity FOREIGN KEY (amenity_id)
    REFERENCES amenities (amenity_id) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB;

-- =====================================================================
-- MODULE 4: RESERVATIONS AND STAYS
-- A reservation is a promise; a stay is what actually happened.
-- =====================================================================

CREATE TABLE reservations (
  reservation_id    INT       NOT NULL AUTO_INCREMENT,    -- shown as RES-0042
  guest_id          INT       NOT NULL,
  created_by        INT       NULL DEFAULT NULL,          -- NULL for online bookings
  source            ENUM('walk_in','phone','online') NOT NULL DEFAULT 'walk_in',
  check_in_date     DATE      NOT NULL,                   -- hotel-local calendar day
  check_out_date    DATE      NOT NULL,                   -- hotel-local calendar day
  adults            TINYINT   NOT NULL,
  children          TINYINT   NOT NULL DEFAULT 0,
  status            ENUM('pending','confirmed','checked_in','checked_out','cancelled','no_show')
                    NOT NULL DEFAULT 'pending',
  special_requests  TEXT      NULL,
  cancel_reason     VARCHAR(255) NULL DEFAULT NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_reservations PRIMARY KEY (reservation_id),
  CONSTRAINT fk_res_guest FOREIGN KEY (guest_id)
    REFERENCES guests (guest_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_res_created_by FOREIGN KEY (created_by)
    REFERENCES staff (staff_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT ck_res_dates  CHECK (check_out_date > check_in_date),
  CONSTRAINT ck_res_adults CHECK (adults >= 1),
  INDEX idx_res_status (status),
  INDEX idx_res_dates (check_in_date, check_out_date)     -- availability query
) ENGINE=InnoDB;

CREATE TABLE reservation_rooms (
  reservation_room_id  INT            NOT NULL AUTO_INCREMENT,
  reservation_id       INT            NOT NULL,
  room_id              INT            NOT NULL,
  rate_per_night       DECIMAL(10,2)  NOT NULL,           -- price snapshot at booking
  CONSTRAINT pk_reservation_rooms PRIMARY KEY (reservation_room_id),
  CONSTRAINT uq_rr_reservation_room UNIQUE (reservation_id, room_id),
  CONSTRAINT fk_rr_reservation FOREIGN KEY (reservation_id)
    REFERENCES reservations (reservation_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_rr_room FOREIGN KEY (room_id)
    REFERENCES rooms (room_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT ck_rr_rate CHECK (rate_per_night > 0)
) ENGINE=InnoDB;

CREATE TABLE stays (
  stay_id              INT       NOT NULL AUTO_INCREMENT,
  reservation_room_id  INT       NOT NULL,
  actual_check_in      DATETIME  NOT NULL,                -- UTC
  actual_check_out     DATETIME  NULL DEFAULT NULL,       -- UTC; NULL until checkout
  checked_in_by        INT       NOT NULL,
  checked_out_by       INT       NULL DEFAULT NULL,
  CONSTRAINT pk_stays PRIMARY KEY (stay_id),
  CONSTRAINT uq_stays_rr UNIQUE (reservation_room_id),
  CONSTRAINT fk_stays_rr FOREIGN KEY (reservation_room_id)
    REFERENCES reservation_rooms (reservation_room_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_stays_in_by FOREIGN KEY (checked_in_by)
    REFERENCES staff (staff_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_stays_out_by FOREIGN KEY (checked_out_by)
    REFERENCES staff (staff_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT ck_stays_times CHECK (actual_check_out IS NULL OR actual_check_out >= actual_check_in)
) ENGINE=InnoDB;
-- A room is currently occupied when its stay has actual_check_out IS NULL.

-- =====================================================================
-- MODULE 5: SERVICES AND BILLING
-- =====================================================================