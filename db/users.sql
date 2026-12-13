-- Users of MaziwaHub: farmers, clerks and managers.
USE maziwahub;

DROP TABLE IF EXISTS users;

CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  phone         CHAR(10)     NOT NULL UNIQUE,
  -- bcrypt always gives a 60 character hash, never the password itself.
  password_hash VARCHAR(60)  NOT NULL,
  role          ENUM('farmer','clerk','manager') NOT NULL,
  -- Only a farmer login is tied to a farmer record.
  farmer_no     VARCHAR(10)  NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_farmer
    FOREIGN KEY (farmer_no) REFERENCES farmers (farmer_no)
    ON UPDATE CASCADE,
  -- A farmer login must point at a farmer; clerks and managers have none.
  CONSTRAINT chk_farmer_login CHECK (
    (role = 'farmer' AND farmer_no IS NOT NULL) OR
    (role <> 'farmer' AND farmer_no IS NULL)
  )
) ENGINE = InnoDB;
