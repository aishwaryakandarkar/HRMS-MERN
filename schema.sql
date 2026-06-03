-- College HRMS Database Schema

-- Drop tables if they exist
DROP TABLE IF EXISTS holidays;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS leave_balances;
DROP TABLE IF EXISTS leaves;
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS users;

-- Users table for authentication
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'employee' CHECK (role IN ('admin', 'employee')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employees profile table
CREATE TABLE employees (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    department VARCHAR(100) NOT NULL,
    designation VARCHAR(100) NOT NULL,
    joining_date DATE NOT NULL,
    salary NUMERIC(12, 2) NOT NULL,
    pan VARCHAR(10),
    aadhar VARCHAR(12),
    status VARCHAR(20) DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
    total_leaves INT DEFAULT 35,
    gender VARCHAR(20) DEFAULT 'Male' CHECK (gender IN ('Male', 'Female', 'Other')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Attendance logging table
CREATE TABLE attendance (
    id SERIAL PRIMARY KEY,
    employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    clock_in TIME NOT NULL,
    clock_out TIME,
    status VARCHAR(20) DEFAULT 'Present' CHECK (status IN ('Present', 'Absent', 'Late', 'Half-Day')),
    UNIQUE (employee_id, date)
);

-- Leave Management table
CREATE TABLE leaves (
    id SERIAL PRIMARY KEY,
    employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('CL', 'SL', 'EL', 'ML', 'PL', 'LOP')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by INT REFERENCES users(id) ON DELETE SET NULL
);

-- Leave Balances table
CREATE TABLE leave_balances (
    id SERIAL PRIMARY KEY,
    employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
    leave_type VARCHAR(10) NOT NULL CHECK (leave_type IN ('CL', 'SL', 'EL', 'ML', 'PL', 'LOP')),
    total_leaves INT NOT NULL,
    used_leaves INT DEFAULT 0,
    year INT DEFAULT EXTRACT(YEAR FROM CURRENT_DATE),
    UNIQUE(employee_id, leave_type, year)
);

-- Expenses table
CREATE TABLE expenses (
  id SERIAL PRIMARY KEY,
  employee_id INT REFERENCES employees(id) ON DELETE CASCADE,
  expense_date DATE NOT NULL,
  category VARCHAR(50) NOT NULL CHECK (category IN ('Food', 'Personal Mileage', 'Transport', 'Miscellaneous', 'Telephone', 'Internet', 'Other')),
  amount NUMERIC(10,2) NOT NULL,
  description TEXT NOT NULL,
  receipt_note TEXT,
  status VARCHAR(20) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  approved_by INT REFERENCES users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Holidays table
CREATE TABLE holidays (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  date DATE NOT NULL,
  type VARCHAR(50) DEFAULT 'Public Holiday'
);

-- Sample Data Seeding
-- Admin Password hash corresponds to 'admin123' hashed with bcrypt
INSERT INTO users (email, password_hash, role) VALUES 
('admin@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'admin'),
('john.doe@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'employee'),
('jane.smith@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'employee');

-- Insert corresponding Employee details (John Doe as Male, Jane Smith as Female)
INSERT INTO employees (user_id, employee_code, first_name, last_name, email, phone, department, designation, joining_date, salary, pan, aadhar, status, total_leaves, gender) VALUES
(2, 'EMP001', 'John', 'Doe', 'john.doe@college.edu', '9876543210', 'Computer Science', 'Assistant Professor', '2023-01-15', 75000.00, 'ABCDE1234F', '123456789012', 'Active', 35, 'Male'),
(3, 'EMP002', 'Jane', 'Smith', 'jane.smith@college.edu', '9876543211', 'Electronics', 'Professor', '2021-06-10', 120000.00, 'WXYZR9876G', '987654321098', 'Active', 35, 'Female');

-- Seed initial attendance records (e.g. today's date)
INSERT INTO attendance (employee_id, date, clock_in, clock_out, status) VALUES
(1, CURRENT_DATE, '09:00:00', '17:00:00', 'Present'),
(2, CURRENT_DATE, '09:45:00', NULL, 'Late');

-- Seed leave balances for John Doe (Male)
INSERT INTO leave_balances (employee_id, leave_type, total_leaves, used_leaves) VALUES
(1, 'CL', 12, 0),
(1, 'SL', 15, 0),
(1, 'EL', 15, 0),
(1, 'ML', 0, 0),
(1, 'PL', 3, 0),
(1, 'LOP', 999, 0);

-- Seed leave balances for Jane Smith (Female)
INSERT INTO leave_balances (employee_id, leave_type, total_leaves, used_leaves) VALUES
(2, 'CL', 12, 0),
(2, 'SL', 15, 0),
(2, 'EL', 15, 0),
(2, 'ML', 90, 0),
(2, 'PL', 3, 0),
(2, 'LOP', 999, 0);

-- Seed initial leaves (using new Maharashtra leave types)
INSERT INTO leaves (employee_id, leave_type, start_date, end_date, reason, status) VALUES
(1, 'SL', CURRENT_DATE + INTERVAL '2 days', CURRENT_DATE + INTERVAL '3 days', 'Fever and medical rest', 'Pending'),
(2, 'CL', CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE - INTERVAL '4 days', 'Family function', 'Approved');

-- Update Jane's CL used balance (2 days used)
UPDATE leave_balances SET used_leaves = 2 WHERE employee_id = 2 AND leave_type = 'CL';

-- Seed Maharashtra 2026 public holidays (15 holidays)
INSERT INTO holidays (name, date, type) VALUES
('New Year Day', '2026-01-01', 'Public Holiday'),
('Republic Day', '2026-01-26', 'Public Holiday'),
('Chhatrapati Shivaji Maharaj Jayanti', '2026-02-19', 'Public Holiday'),
('Holi (Second Day)', '2026-03-05', 'Public Holiday'),
('Gudi Padwa', '2026-03-19', 'Public Holiday'),
('Ram Navami', '2026-03-27', 'Public Holiday'),
('Good Friday', '2026-04-02', 'Public Holiday'),
('Dr. Ambedkar Jayanti', '2026-04-14', 'Public Holiday'),
('Maharashtra Day', '2026-05-01', 'Public Holiday'),
('Buddha Purnima', '2026-05-26', 'Public Holiday'),
('Independence Day', '2026-08-15', 'Public Holiday'),
('Eid-e-Milad', '2026-09-15', 'Public Holiday'),
('Mahatma Gandhi Jayanti', '2026-10-02', 'Public Holiday'),
('Dussehra (Vijayadashami)', '2026-10-22', 'Public Holiday'),
('Diwali (Laxmi Puja)', '2026-11-08', 'Public Holiday'),
('Christmas', '2026-12-25', 'Public Holiday');

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title        VARCHAR(150) NOT NULL,
  message      TEXT NOT NULL,
  type         VARCHAR(50) NOT NULL,
  is_read      BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMP DEFAULT NOW()
);

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id),
  user_email  VARCHAR(150),
  action      VARCHAR(100) NOT NULL,
  target_type VARCHAR(50),
  target_id   INTEGER,
  details     JSONB,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Refresh tokens
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Appraisal Cycles
CREATE TABLE IF NOT EXISTS appraisal_cycles (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  year        INTEGER NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  status      VARCHAR(20) DEFAULT 'open',
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Appraisals
CREATE TABLE IF NOT EXISTS appraisals (
  id                  SERIAL PRIMARY KEY,
  cycle_id            INTEGER REFERENCES appraisal_cycles(id),
  employee_id         INTEGER REFERENCES employees(id),
  self_rating         INTEGER CHECK (self_rating BETWEEN 1 AND 5),
  self_comments       TEXT,
  self_submitted_at   TIMESTAMP,
  manager_rating      INTEGER CHECK (manager_rating BETWEEN 1 AND 5),
  manager_comments    TEXT,
  manager_reviewed_at TIMESTAMP,
  recommended_increment_pct NUMERIC(5,2),
  status              VARCHAR(30) DEFAULT 'pending_self',
  created_at          TIMESTAMP DEFAULT NOW(),
  UNIQUE(cycle_id, employee_id)
);

-- KPI Scores
CREATE TABLE IF NOT EXISTS kpi_scores (
  id           SERIAL PRIMARY KEY,
  appraisal_id INTEGER REFERENCES appraisals(id) ON DELETE CASCADE,
  kpi_name     VARCHAR(100) NOT NULL,
  self_score   INTEGER CHECK (self_score BETWEEN 1 AND 5),
  manager_score INTEGER CHECK (manager_score BETWEEN 1 AND 5)
);
