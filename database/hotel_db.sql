-- =====================================================================
--  Hotel Management System (HMS) - MySQL schema
--  17 tables | InnoDB | utf8mb4 | requires MySQL 8.0.16 or later
--  (CHECK constraints are silently ignored before 8.0.16)
-- =====================================================================
--  Conventions (from the data dictionary)
--   * Every timestamp is stored in UTC; the app displays Asia/Karachi.
--   * Money is DECIMAL(10,2). Prices are snapshotted into
--     reservation_rooms.rate_per_night, service_orders.unit_price and
--     invoice_items.unit_price.
--   * Every FK is ON DELETE RESTRICT, except invoice_items.invoice_id,
--     room_type_amenities.room_type_id and room_type_amenities.amenity_id
--     (ON DELETE CASCADE).
--   * Guests, reservations, stays, services and staff are never deleted:
--     use a status or is_active instead.
-- =====================================================================

-- Version guard: must show 8.0.16 or later
SELECT VERSION() AS mysql_version;

CREATE DATABASE IF NOT EXISTS hotel_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE hotel_db;

-- UTC for this session. For a permanent setting add to my.ini / my.cnf:
--   [mysqld]
--   default-time-zone = '+00:00'
-- (The Qt application must also run  SET time_zone = '+00:00';  on every connection.)
SET time_zone = '+00:00';

-- =====================================================================
-- MODULE 1: STAFF AND ACCESS
-- =====================================================================

CREATE TABLE roles (
  role_id      INT           NOT NULL AUTO_INCREMENT,
  role_name    VARCHAR(50)   NOT NULL,
  description  VARCHAR(255)  NULL DEFAULT NULL,
  CONSTRAINT pk_roles PRIMARY KEY (role_id),
  CONSTRAINT uq_roles_name UNIQUE (role_name)
) ENGINE=InnoDB;

CREATE TABLE staff (
  staff_id       INT           NOT NULL AUTO_INCREMENT,
  role_id        INT           NOT NULL,
  first_name     VARCHAR(50)   NOT NULL,
  last_name      VARCHAR(50)   NOT NULL,
  username       VARCHAR(50)   NOT NULL,
  password_hash  VARCHAR(255)  NOT NULL,            -- libsodium Argon2id encoded hash (salt included)
  email          VARCHAR(100)  NULL DEFAULT NULL,
  phone          VARCHAR(20)   NULL DEFAULT NULL,
  hire_date      DATE          NULL DEFAULT NULL,
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_staff PRIMARY KEY (staff_id),
  CONSTRAINT uq_staff_username UNIQUE (username),
  CONSTRAINT uq_staff_email UNIQUE (email),
  CONSTRAINT fk_staff_role FOREIGN KEY (role_id)
    REFERENCES roles (role_id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB;

-- =====================================================================
-- MODULE 2: GUESTS
-- =====================================================================

CREATE TABLE guests (
  guest_id       INT           NOT NULL AUTO_INCREMENT,
  first_name     VARCHAR(50)   NOT NULL,
  last_name      VARCHAR(50)   NOT NULL,
  gender         ENUM('M','F','Other') NULL DEFAULT NULL,
  date_of_birth  DATE          NULL DEFAULT NULL,
  email          VARCHAR(100)  NULL DEFAULT NULL,
  phone          VARCHAR(20)   NOT NULL,
  nationality    VARCHAR(50)   NULL DEFAULT NULL,
  address        VARCHAR(255)  NULL DEFAULT NULL,
  city           VARCHAR(50)   NULL DEFAULT NULL,
  id_type        ENUM('CNIC','Passport','License','Other') NULL DEFAULT NULL,
  id_number      VARCHAR(50)   NULL DEFAULT NULL,
  created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_guests PRIMARY KEY (guest_id),
  -- ID fields are optional at booking, but must both be filled before check-in
  CONSTRAINT uq_guests_id UNIQUE (id_type, id_number),
  INDEX idx_guests_email (email),
  INDEX idx_guests_phone (phone)
) ENGINE=InnoDB;

-- =====================================================================
-- MODULE 3: ROOMS
-- =====================================================================

CREATE TABLE room_types (
  room_type_id  INT            NOT NULL AUTO_INCREMENT,
  name          VARCHAR(50)    NOT NULL,
  description   TEXT           NULL,
  base_price    DECIMAL(10,2)  NOT NULL,
  max_adults    TINYINT        NOT NULL,
  max_children  TINYINT        NOT NULL DEFAULT 0,
  bed_type      VARCHAR(30)    NULL DEFAULT NULL,
  CONSTRAINT pk_room_types PRIMARY KEY (room_type_id),
  CONSTRAINT uq_room_types_name UNIQUE (name),
  CONSTRAINT ck_room_types_price  CHECK (base_price > 0),
  CONSTRAINT ck_room_types_adults CHECK (max_adults >= 1)
) ENGINE=InnoDB;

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
