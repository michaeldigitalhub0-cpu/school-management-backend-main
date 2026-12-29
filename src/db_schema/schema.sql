-- =====================================================================
-- SCHOOL MANAGEMENT SYSTEM - SCHEMA
-- V- 1.2.0
--   * school_staff added as the shared parent of teacher / principal / bursary
--     (salary and date_joined now live in one place)
--   * payroll now references school_staff
--   * fixed trigger syntax (no DELIMITER needed for single-statement triggers)
--   * student_fee_balance ignores voided payments
-- =====================================================================

DROP DATABASE IF EXISTS school_management_system;

CREATE DATABASE school_management_system;

USE school_management_system;

-- =====================================================================
-- 1. USER (supertype - admin has no extra attributes, so no admin table)
-- =====================================================================

CREATE TABLE user (
    user_id CHAR(9) NOT NULL,
    fName VARCHAR(15) NOT NULL,
    lName VARCHAR(15) NOT NULL,
    mName VARCHAR(15),
    dob DATE NOT NULL,
    gender CHAR NOT NULL,
    email VARCHAR(50),
    phone CHAR(13) NOT NULL,
    contact_address LONGTEXT NOT NULL,
    user_role VARCHAR(10) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_phone UNIQUE (phone),
    CONSTRAINT chk_user_gender CHECK (gender IN ('M', 'F')),
    CONSTRAINT chk_user_role CHECK (
        user_role IN (
            'admin',
            'teacher',
            'student',
            'guardian',
            'bursary',
            'principal',
            'director'
        )
    )
);

-- =====================================================================
-- 2. SUBTYPES OF USER
--    STAFF (supertype of teacher / principal / bursary), GUARDIAN, STUDENT
-- =====================================================================

CREATE TABLE school_staff (
    staff_id CHAR(9) NOT NULL,
    salary DECIMAL(10, 2) DEFAULT NULL,
    date_joined DATE NOT NULL,
    PRIMARY KEY (staff_id),
    FOREIGN KEY (staff_id) REFERENCES user (user_id) ON DELETE CASCADE,
    CONSTRAINT chk_staff_salary CHECK (
        salary IS NULL
        OR salary >= 0
    )
);

CREATE TABLE school_teacher (
    staff_id CHAR(9) NOT NULL,
    PRIMARY KEY (staff_id),
    FOREIGN KEY (staff_id) REFERENCES school_staff (staff_id) ON DELETE CASCADE
);

CREATE TABLE school_principal (
    staff_id CHAR(9) NOT NULL,
    PRIMARY KEY (staff_id),
    FOREIGN KEY (staff_id) REFERENCES school_staff (staff_id) ON DELETE CASCADE
);

CREATE TABLE school_bursary (
    staff_id CHAR(9) NOT NULL,
    PRIMARY KEY (staff_id),
    FOREIGN KEY (staff_id) REFERENCES school_staff (staff_id) ON DELETE CASCADE
);

CREATE TABLE school_guardian (
    guardian_id CHAR(9) NOT NULL,
    alt_contact CHAR(13) DEFAULT NULL,
    relationship VARCHAR(15) NOT NULL,
    PRIMARY KEY (guardian_id),
    FOREIGN KEY (guardian_id) REFERENCES user (user_id) ON DELETE CASCADE,
    CONSTRAINT chk_guardian_relationship CHECK (
        relationship IN (
            'father',
            'mother',
            'uncle',
            'aunt',
            'sibling',
            'grandparent',
            'other'
        )
    )
);

CREATE TABLE school_student (
    student_id CHAR(9) NOT NULL,
    year_admitted INT NOT NULL,
    guardian_id CHAR(9) DEFAULT NULL,
    PRIMARY KEY (student_id),
    FOREIGN KEY (student_id) REFERENCES user (user_id) ON DELETE CASCADE,
    FOREIGN KEY (guardian_id) REFERENCES school_guardian (guardian_id) ON DELETE SET NULL
);

-- =====================================================================
-- 3. CLASS HIERARCHY: DOMAIN -> GROUP -> ARM
-- =====================================================================

CREATE TABLE class_domain (
    domain_id CHAR(9) NOT NULL,
    domain_name VARCHAR(15) NOT NULL,
    principal_id CHAR(9) DEFAULT NULL,
    PRIMARY KEY (domain_id),
    CONSTRAINT uq_domain_name UNIQUE (domain_name),
    FOREIGN KEY (principal_id) REFERENCES school_principal (staff_id) ON DELETE SET NULL
);

CREATE TABLE class_group (
    group_id CHAR(9) NOT NULL,
    domain_id CHAR(9) NOT NULL,
    group_name VARCHAR(10) NOT NULL,
    PRIMARY KEY (group_id),
    FOREIGN KEY (domain_id) REFERENCES class_domain (domain_id) ON DELETE CASCADE,
    CONSTRAINT uq_group_per_domain UNIQUE (domain_id, group_name)
);

CREATE TABLE class_arm (
    arm_id CHAR(9) NOT NULL,
    group_id CHAR(9) NOT NULL,
    arm_name CHAR NOT NULL,
    form_teacher CHAR(9) DEFAULT NULL,
    PRIMARY KEY (arm_id),
    FOREIGN KEY (group_id) REFERENCES class_group (group_id) ON DELETE CASCADE,
    FOREIGN KEY (form_teacher) REFERENCES school_teacher (staff_id),
    CONSTRAINT uq_form_teacher UNIQUE (form_teacher), -- 1 teacher = 1 arm
    CONSTRAINT uq_arm_per_group UNIQUE (group_id, arm_name)
);

CREATE TABLE student_class (
    student_id CHAR(9) NOT NULL,
    arm_id CHAR(9) NOT NULL,
    PRIMARY KEY (student_id),
    FOREIGN KEY (student_id) REFERENCES school_student (student_id) ON DELETE CASCADE,
    FOREIGN KEY (arm_id) REFERENCES class_arm (arm_id) ON DELETE CASCADE
);

-- =====================================================================
-- 4. SUBJECTS AND ASSIGNMENTS
-- =====================================================================

CREATE TABLE subject (
    subject_id CHAR(9) NOT NULL,
    subject_name VARCHAR(20) NOT NULL,
    group_id CHAR(9) NOT NULL,
    PRIMARY KEY (subject_id),
    CONSTRAINT uq_subject_per_group UNIQUE (subject_name, group_id),
    FOREIGN KEY (group_id) REFERENCES class_group (group_id)
);

CREATE TABLE subject_assignment (
    assignment_id CHAR(9) NOT NULL,
    group_id CHAR(9) NOT NULL,
    subject_id CHAR(9) NOT NULL,
    teacher_id CHAR(9),
    PRIMARY KEY (assignment_id),
    FOREIGN KEY (group_id) REFERENCES class_group (group_id),
    FOREIGN KEY (subject_id) REFERENCES subject (subject_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES school_teacher (staff_id),
    -- one assignment (one teacher) per subject per class group
    CONSTRAINT uq_assignment_per_subject UNIQUE (group_id, subject_id)
);

-- =====================================================================
-- 5. TIMETABLE
-- =====================================================================

CREATE TABLE timetable_slot (
    slot_id CHAR(9) NOT NULL,
    arm_id CHAR(9) NOT NULL,
    assignment_id CHAR(9) DEFAULT NULL,
    teacher_id CHAR(9) DEFAULT NULL, -- denormalized from subject_assignment, for conflict checking
    day_of_week VARCHAR(10) NOT NULL,
    time_allocated CHAR(11) NOT NULL,
    PRIMARY KEY (slot_id),
    FOREIGN KEY (arm_id) REFERENCES class_arm (arm_id) ON DELETE CASCADE,
    FOREIGN KEY (assignment_id) REFERENCES subject_assignment (assignment_id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES school_teacher (staff_id),
    CONSTRAINT uq_arm_day_period UNIQUE (
        arm_id,
        day_of_week,
        time_allocated
    ),
    CONSTRAINT uq_teacher_day_period UNIQUE (
        teacher_id,
        day_of_week,
        time_allocated
    )
);

-- =====================================================================
-- 6. ATTENDANCE (event + per-student outcome)
-- =====================================================================

CREATE TABLE attendance (
    attendance_id CHAR(9) NOT NULL,
    date_taken DATE NOT NULL,
    form_teacher CHAR(9) NOT NULL,
    class_arm CHAR(9) NOT NULL,
    PRIMARY KEY (attendance_id),
    FOREIGN KEY (form_teacher) REFERENCES school_teacher (staff_id),
    FOREIGN KEY (class_arm) REFERENCES class_arm (arm_id) ON DELETE CASCADE,
    CONSTRAINT uq_arm_date UNIQUE (class_arm, date_taken)
);

CREATE TABLE attendance_record (
    attendance_id CHAR(9) NOT NULL,
    student_id CHAR(9) NOT NULL,
    status VARCHAR(10) NOT NULL,
    PRIMARY KEY (attendance_id, student_id),
    FOREIGN KEY (attendance_id) REFERENCES attendance (attendance_id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES school_student (student_id) ON DELETE CASCADE,
    CONSTRAINT chk_attendance_status CHECK (
        status IN ('present', 'absent')
    )
);

-- =====================================================================
-- 7. GRADES (total is filled in by the triggers at the bottom)
-- =====================================================================

CREATE TABLE student_grade (
    grade_id CHAR(9) NOT NULL,
    student_id CHAR(9) NOT NULL,
    assignment_id CHAR(9) NOT NULL,
    school_session CHAR(9) NOT NULL,
    term VARCHAR(15) NOT NULL,
    firstCA DECIMAL(4, 1) NOT NULL DEFAULT 0.0,
    secondCA DECIMAL(4, 1) NOT NULL DEFAULT 0.0,
    exam DECIMAL(4, 1) NOT NULL DEFAULT 0.0,
    total DECIMAL(4, 1) NOT NULL DEFAULT 0.0,
    PRIMARY KEY (grade_id),
    FOREIGN KEY (student_id) REFERENCES school_student (student_id) ON DELETE CASCADE,
    FOREIGN KEY (assignment_id) REFERENCES subject_assignment (assignment_id) ON DELETE CASCADE,
    CONSTRAINT uq_student_assignment_term UNIQUE (
        student_id,
        assignment_id,
        school_session,
        term
    ),
    CONSTRAINT chk_grade_scores CHECK (
        firstCA BETWEEN 0 AND 20
        AND secondCA BETWEEN 0 AND 20
        AND exam BETWEEN 0 AND 60
    )
);

-- =====================================================================
-- 8. ANNOUNCEMENT
-- =====================================================================

CREATE TABLE announcement (
    announcement_id CHAR(9) NOT NULL,
    title VARCHAR(100) NOT NULL,
    body VARCHAR(500) NOT NULL,
    audience VARCHAR(10) NOT NULL,
    posted_by CHAR(9) NOT NULL,
    date_posted DATE NOT NULL,
    PRIMARY KEY (announcement_id),
    FOREIGN KEY (posted_by) REFERENCES user (user_id) ON DELETE CASCADE,
    CONSTRAINT chk_announcement_audience CHECK (
        audience IN (
            'all',
            'students',
            'teachers',
            'guardians',
            'staff'
        )
    )
);

-- =====================================================================
-- 9. FINANCE
-- =====================================================================

CREATE TABLE fee_structure (
    fee_id INT AUTO_INCREMENT NOT NULL,
    group_id CHAR(9) NOT NULL,
    term VARCHAR(10) NOT NULL,
    fee_name VARCHAR(30) NOT NULL,
    school_session CHAR(9) NOT NULL,
    amount DECIMAL(10, 2) DEFAULT 0.00,
    PRIMARY KEY (fee_id),
    FOREIGN KEY (group_id) REFERENCES class_group (group_id),
    CONSTRAINT school_term CHECK (
        term IN ('first', 'second', 'third')
    ),
    CONSTRAINT uq_fee_per_group_term UNIQUE (
        group_id,
        term,
        school_session,
        fee_name
    )
);

CREATE TABLE fee_payment (
    payment_id INT AUTO_INCREMENT NOT NULL,
    student_id CHAR(9) NOT NULL,
    fee_id INT NOT NULL,
    amount_paid DECIMAL(10, 2) DEFAULT 0.00,
    payment_date DATE NOT NULL,
    method VARCHAR(10) NOT NULL,
    reference VARCHAR(50) UNIQUE,
    recorded_by CHAR(9) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_void TINYINT(1) NOT NULL DEFAULT 0,
    void_reason VARCHAR(255) DEFAULT NULL,
    PRIMARY KEY (payment_id),
    FOREIGN KEY (fee_id) REFERENCES fee_structure (fee_id),
    FOREIGN KEY (student_id) REFERENCES school_student (student_id),
    FOREIGN KEY (recorded_by) REFERENCES user (user_id),
    CONSTRAINT chk_payment_amount CHECK (amount_paid > 0),
    CONSTRAINT payment_method CHECK (
        method IN ('cash', 'transfer', 'online')
    )
);

CREATE TABLE payroll (
    payroll_id INT AUTO_INCREMENT NOT NULL,
    payment_date DATE NOT NULL,
    payment_period VARCHAR(20) NOT NULL, -- month-year
    staff_id CHAR(9) NOT NULL,
    basic_salary DECIMAL(10, 2) DEFAULT 0.00,
    tax DECIMAL(10, 2) DEFAULT 0.00,
    bonus DECIMAL(10, 2) DEFAULT 0.00,
    net_payment DECIMAL(10, 2) DEFAULT 0.00,
    PRIMARY KEY (payroll_id),
    FOREIGN KEY (staff_id) REFERENCES school_staff (staff_id),
    -- a staff member is paid once per period
    CONSTRAINT uq_payroll_staff_period UNIQUE (staff_id, payment_period)
);

CREATE TABLE expenditure (
    expenditure_id CHAR(9) PRIMARY KEY NOT NULL,
    category VARCHAR(20) NOT NULL,
    vendor VARCHAR(50) NOT NULL,
    amount DECIMAL(10, 2) DEFAULT 0.00,
    date_incurred DATE NOT NULL
);

CREATE TABLE budget (
    budget_id CHAR(9) PRIMARY KEY NOT NULL,
    category VARCHAR(20) NOT NULL,
    term VARCHAR(7) NOT NULL,
    planned_amount DECIMAL(10, 2) DEFAULT 0.00,
    actual_amount DECIMAL(10, 2) DEFAULT 0.00,
    description LONGTEXT NOT NULL
);

-- =====================================================================
-- 10. VIEWS
-- =====================================================================

CREATE VIEW student_fee_balance AS
SELECT
    sc.student_id,
    fs.fee_id,
    fs.term,
    fs.fee_name,
    fs.amount AS amount_due,
    COALESCE(SUM(fp.amount_paid), 0) AS total_paid,
    fs.amount - COALESCE(SUM(fp.amount_paid), 0) AS balance,
    CASE
        WHEN COALESCE(SUM(fp.amount_paid), 0) >= fs.amount THEN 'paid'
        WHEN COALESCE(SUM(fp.amount_paid), 0) > 0 THEN 'partial'
        ELSE 'unpaid'
    END AS payment_status
FROM
    student_class sc
    JOIN class_arm ca ON ca.arm_id = sc.arm_id
    JOIN fee_structure fs ON fs.group_id = ca.group_id
    LEFT JOIN fee_payment fp ON fp.student_id = sc.student_id
    AND fp.fee_id = fs.fee_id
    AND fp.is_void = 0
GROUP BY
    sc.student_id,
    fs.fee_id,
    fs.term,
    fs.fee_name,
    fs.amount;

-- =====================================================================
-- 11. TRIGGERS (single-statement bodies, so no DELIMITER is needed)
-- =====================================================================

CREATE TRIGGER trg_grades_total_insert
BEFORE INSERT ON student_grade
FOR EACH ROW
SET NEW.total = NEW.firstCA + NEW.secondCA + NEW.exam;

CREATE TRIGGER trg_grades_total_update
BEFORE UPDATE ON student_grade
FOR EACH ROW
SET NEW.total = NEW.firstCA + NEW.secondCA + NEW.exam;

CREATE TRIGGER trg_payments_no_delete
BEFORE DELETE ON fee_payment
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Payments cannot be deleted. Void them instead.';
