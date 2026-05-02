git init
-- Drop existing objects if needed (run this first if restarting)
DROP TABLE USAGE_LOG CASCADE CONSTRAINTS;
DROP TABLE BOOKING CASCADE CONSTRAINTS;
DROP TABLE RESOURCES CASCADE CONSTRAINTS;
DROP TABLE STUDENT CASCADE CONSTRAINTS;
DROP TABLE ADMIN CASCADE CONSTRAINTS;

-- Create tables
CREATE TABLE STUDENT (
    student_id NUMBER PRIMARY KEY,
    name VARCHAR2(100),
    hostel_block VARCHAR2(10),
    room_no VARCHAR2(10),
    phone_no VARCHAR2(15),
    penalty_due NUMBER DEFAULT 0
);

CREATE TABLE RESOURCES (
    resource_id NUMBER PRIMARY KEY,
    resource_name VARCHAR2(100),
    category VARCHAR2(50),
    status VARCHAR2(20),
    maxuse_limit NUMBER
);

CREATE TABLE ADMIN (
    admin_id NUMBER PRIMARY KEY,
    username VARCHAR2(50),
    password VARCHAR2(50)
);

CREATE TABLE BOOKING (
    booking_id NUMBER PRIMARY KEY,
    student_id NUMBER,
    resource_id NUMBER,
    admin_id NUMBER,
    start_time TIMESTAMP,
    expected_end_time TIMESTAMP,
    actual_end_time TIMESTAMP,
    status VARCHAR2(20),

    CONSTRAINT fk_student
        FOREIGN KEY (student_id)
        REFERENCES STUDENT(student_id),

    CONSTRAINT fk_resource
        FOREIGN KEY (resource_id)
        REFERENCES RESOURCES(resource_id),

    CONSTRAINT fk_admin
        FOREIGN KEY (admin_id)
        REFERENCES ADMIN(admin_id)
);

CREATE TABLE USAGE_LOG (
    log_id NUMBER PRIMARY KEY,
    booking_id NUMBER,
    usage_duration NUMBER,
    fine_amount NUMBER,

    CONSTRAINT fk_booking
        FOREIGN KEY (booking_id)
        REFERENCES BOOKING(booking_id)
);

-- Insert data
INSERT INTO STUDENT VALUES (1, 'Harshit', 'A', '101', '9876543210', 0);
INSERT INTO STUDENT VALUES (2, 'Rahul', 'B', '202', '9876500000', 0);

INSERT INTO ADMIN VALUES (1, 'admin1', 'pass123');
INSERT INTO ADMIN VALUES (2, 'admin2', 'pass456');

INSERT INTO RESOURCES VALUES (1, 'Washing Machine 1', 'Appliance', 'Available', 60);
INSERT INTO RESOURCES VALUES (2, 'Microwave 1', 'Appliance', 'Available', 15);
COMMIT;

-- Function
CREATE OR REPLACE FUNCTION calculate_fine(
    p_expected TIMESTAMP,
    p_actual TIMESTAMP
) RETURN NUMBER
IS
    v_minutes NUMBER;
BEGIN
    v_minutes := (p_actual - p_expected) * 24 * 60;
    
    IF v_minutes > 0 THEN
        RETURN v_minutes * 2; -- Rs 2 per extra minute
    ELSE
        RETURN 0;
    END IF;
END;
/

-- Trigger
CREATE OR REPLACE TRIGGER prevent_double_booking
BEFORE INSERT ON BOOKING
FOR EACH ROW
DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*)
    INTO v_count
    FROM BOOKING
    WHERE resource_id = :NEW.resource_id
    AND status = 'Active';
    
    IF v_count > 0 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Resource already booked!');
    END IF;
END;
/

-- Corrected procedure with admin_id parameter
CREATE OR REPLACE PROCEDURE book_resource(
    p_booking_id NUMBER,
    p_student_id NUMBER,
    p_resource_id NUMBER,
    p_admin_id NUMBER,
    p_start TIMESTAMP,
    p_expected TIMESTAMP
)
IS
BEGIN
    INSERT INTO BOOKING
    VALUES (p_booking_id, p_student_id, p_resource_id, p_admin_id,
            p_start, p_expected, NULL, 'Active');
            
    UPDATE RESOURCES
    SET status = 'InUse'
    WHERE resource_id = p_resource_id;
    
    COMMIT;
END;
/

-- Corrected release procedure with proper log_id
CREATE OR REPLACE PROCEDURE release_resource(
    p_booking_id NUMBER,
    p_actual TIMESTAMP
)
IS
    v_expected TIMESTAMP;
    v_fine NUMBER;
    v_resource_id NUMBER;
    v_duration NUMBER;
    v_log_id NUMBER;
BEGIN
    -- Get expected time and resource_id
    SELECT expected_end_time, resource_id
    INTO v_expected, v_resource_id
    FROM BOOKING
    WHERE booking_id = p_booking_id;
    
    -- Calculate duration in minutes
    v_duration := (p_actual - 
                   (SELECT start_time FROM BOOKING WHERE booking_id = p_booking_id)) 
                   * 24 * 60;
    
    -- Update booking
    UPDATE BOOKING
    SET actual_end_time = p_actual,
        status = 'Completed'
    WHERE booking_id = p_booking_id;
    
    -- Update resource status
    UPDATE RESOURCES
    SET status = 'Available'
    WHERE resource_id = v_resource_id;
    
    -- Calculate fine
    v_fine := calculate_fine(v_expected, p_actual);
    
    -- Generate unique log_id (simple sequence approach)
    SELECT NVL(MAX(log_id), 0) + 1 INTO v_log_id FROM USAGE_LOG;
    
    -- Insert usage log
    INSERT INTO USAGE_LOG
    VALUES (v_log_id, p_booking_id, v_duration, v_fine);
    
    -- Update student penalty if fine exists
    IF v_fine > 0 THEN
        UPDATE STUDENT
        SET penalty_due = penalty_due + v_fine
        WHERE student_id = (SELECT student_id FROM BOOKING WHERE booking_id = p_booking_id);
    END IF;
    
    COMMIT;
END;
/

-- View
CREATE OR REPLACE VIEW ACTIVE_BOOKINGS AS
SELECT * FROM BOOKING
WHERE status = 'Active';

-- Test the procedures
BEGIN
  book_resource(1, 2, 1, 1, SYSTIMESTAMP, SYSTIMESTAMP + INTERVAL '60' MINUTE);
END;
/

-- Check results
SELECT * FROM BOOKING;
SELECT * FROM RESOURCES;
SELECT * FROM ACTIVE_BOOKINGS;

-- Test releasing a resource (simulating late return)
BEGIN
  release_resource(1, SYSTIMESTAMP + INTERVAL '75' MINUTE);
END;
/

-- Check final results
SELECT * FROM BOOKING;
SELECT * FROM USAGE_LOG;
SELECT * FROM STUDENT;
SELECT * FROM RESOURCES;