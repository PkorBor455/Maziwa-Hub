-- MaziwaHub database: Elgon Valley Dairy Cooperative
-- Three tables: centres, farmers, deliveries.

CREATE DATABASE IF NOT EXISTS maziwahub
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE maziwahub;

-- Drop in the right order: children before parents.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS deliveries;
DROP TABLE IF EXISTS farmers;
DROP TABLE IF EXISTS centres;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Collection centres. One centre serves many farmers and many deliveries.
CREATE TABLE centres (
  centre_id      INT AUTO_INCREMENT PRIMARY KEY,
  centre_name    VARCHAR(60)   NOT NULL UNIQUE,
  rate_per_litre DECIMAL(6,2)  NOT NULL,
  CONSTRAINT chk_centre_rate CHECK (rate_per_litre > 0)
) ENGINE = InnoDB;

-- 2. Farmers. One row per farmer, so one phone number per farmer.
CREATE TABLE farmers (
  farmer_no  VARCHAR(10)  PRIMARY KEY,
  full_name  VARCHAR(80)  NOT NULL,
  phone      CHAR(10)     NOT NULL UNIQUE,
  centre_id  INT          NOT NULL,
  CONSTRAINT fk_farmers_centre
    FOREIGN KEY (centre_id) REFERENCES centres (centre_id)
    ON UPDATE CASCADE
) ENGINE = InnoDB;

-- 3. Deliveries. One row per delivery, linked to one farmer and one centre.
CREATE TABLE deliveries (
  delivery_id   INT AUTO_INCREMENT PRIMARY KEY,
  delivery_no   VARCHAR(10)  NOT NULL UNIQUE,
  farmer_no     VARCHAR(10)  NOT NULL,
  centre_id     INT          NOT NULL,
  delivery_date DATE         NOT NULL,
  litres        DECIMAL(6,2) NOT NULL,
  rate          DECIMAL(6,2) NOT NULL,
  amount        DECIMAL(10,2) GENERATED ALWAYS AS (litres * rate) STORED,
  -- The rule the old flat table was missing: litres can never be zero or negative.
  CONSTRAINT chk_litres_positive CHECK (litres > 0),
  CONSTRAINT chk_rate_positive CHECK (rate > 0),
  CONSTRAINT fk_deliveries_farmer
    FOREIGN KEY (farmer_no) REFERENCES farmers (farmer_no)
    ON UPDATE CASCADE,
  CONSTRAINT fk_deliveries_centre
    FOREIGN KEY (centre_id) REFERENCES centres (centre_id)
    ON UPDATE CASCADE
) ENGINE = InnoDB;
