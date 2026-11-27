CREATE TABLE airport (
 code CHAR(3) PRIMARY KEY,
 city VARCHAR(60) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE aircraft (
 id INT PRIMARY KEY AUTO_INCREMENT,
 tail VARCHAR(12) NOT NULL UNIQUE,
 capacity INT NOT NULL CHECK(capacity BETWEEN 1 AND 60)
) ENGINE=InnoDB;
CREATE TABLE flight (
 id INT PRIMARY KEY AUTO_INCREMENT,
 number VARCHAR(8) NOT NULL UNIQUE,
 origin CHAR(3) NOT NULL,
 destination CHAR(3) NOT NULL,
 FOREIGN KEY(origin) REFERENCES airport(code),
 FOREIGN KEY(destination) REFERENCES airport(code),
 CHECK(origin <> destination)
) ENGINE=InnoDB;
CREATE TABLE departure (
 id INT PRIMARY KEY AUTO_INCREMENT,
 flight_id INT NOT NULL,
 aircraft_id INT NOT NULL,
 leaves_at DATETIME NOT NULL,
 arrives_at DATETIME NOT NULL,
 fare_cents INT NOT NULL CHECK(fare_cents BETWEEN 1 AND 1000000),
 FOREIGN KEY(flight_id) REFERENCES flight(id),
 FOREIGN KEY(aircraft_id) REFERENCES aircraft(id),
 UNIQUE(flight_id, leaves_at),
 INDEX departure_time(leaves_at),
 CHECK(arrives_at > leaves_at)
) ENGINE=InnoDB;
CREATE TABLE account (
 id INT PRIMARY KEY AUTO_INCREMENT,
 email VARCHAR(150) NOT NULL UNIQUE,
 password_hash VARCHAR(170) NOT NULL,
 role ENUM('customer','admin') NOT NULL DEFAULT 'customer'
) ENGINE=InnoDB;
CREATE TABLE booking (
 id INT PRIMARY KEY AUTO_INCREMENT,
 ref CHAR(12) NOT NULL UNIQUE,
 owner_id INT NOT NULL,
 departure_id INT NOT NULL,
 unit_cents INT NOT NULL,
 status ENUM('confirmed','cancelled') NOT NULL DEFAULT 'confirmed',
 FOREIGN KEY(owner_id) REFERENCES account(id),
 FOREIGN KEY(departure_id) REFERENCES departure(id),
 UNIQUE(id, departure_id)
) ENGINE=InnoDB;
CREATE TABLE passenger (
 id INT PRIMARY KEY AUTO_INCREMENT,
 booking_id INT NOT NULL,
 departure_id INT NOT NULL,
 full_name VARCHAR(80) NOT NULL,
 seat_no INT NOT NULL CHECK(seat_no BETWEEN 1 AND 60),
 released BOOLEAN NOT NULL DEFAULT FALSE,
 active_seat INT GENERATED ALWAYS AS (IF(released,NULL,seat_no)) STORED,
 FOREIGN KEY(booking_id,departure_id) REFERENCES booking(id,departure_id),
 UNIQUE(departure_id,active_seat),
 UNIQUE(booking_id,seat_no)
) ENGINE=InnoDB;
CREATE TABLE payment (
 booking_id INT PRIMARY KEY,
 amount_cents INT NOT NULL,
 state ENUM('simulated','reversed') NOT NULL DEFAULT 'simulated',
 FOREIGN KEY(booking_id) REFERENCES booking(id)
) ENGINE=InnoDB;
