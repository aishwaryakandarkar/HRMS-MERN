-- College HRMS Database Schema

-- Drop tables if they exist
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
    leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('Casual', 'Sick', 'Earned', 'Maternity', 'LOP')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by INT REFERENCES users(id) ON DELETE SET NULL
);

-- Sample Data Seeding
-- Admin Password hash corresponds to 'admin123' hashed with bcrypt
INSERT INTO users (email, password_hash, role) VALUES 
('admin@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'admin'),
('john.doe@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'employee'),
('jane.smith@college.edu', '$2a$10$JUjkhyNvBcVI.e.s3cIJXOIZJYfTWC59sePI.XKJbt8DnlLPvJB8i', 'employee');

-- Insert corresponding Employee details
INSERT INTO employees (user_id, employee_code, first_name, last_name, email, phone, department, designation, joining_date, salary, pan, aadhar, status, total_leaves) VALUES
(2, 'EMP001', 'John', 'Doe', 'john.doe@college.edu', '9876543210', 'Computer Science', 'Assistant Professor', '2023-01-15', 75000.00, 'ABCDE1234F', '123456789012', 'Active', 35),
(3, 'EMP002', 'Jane', 'Smith', 'jane.smith@college.edu', '9876543211', 'Electronics', 'Professor', '2021-06-10', 120000.00, 'WXYZR9876G', '987654321098', 'Active', 35);

-- Seed initial attendance records (e.g. today's date)
INSERT INTO attendance (employee_id, date, clock_in, clock_out, status) VALUES
(1, CURRENT_DATE, '09:00:00', '17:00:00', 'Present'),
(2, CURRENT_DATE, '09:45:00', NULL, 'Late');

-- Seed initial leaves
INSERT INTO leaves (employee_id, leave_type, start_date, end_date, reason, status) VALUES
(1, 'Sick', CURRENT_DATE + INTERVAL '2 days', CURRENT_DATE + INTERVAL '3 days', 'Fever and medical rest', 'Pending'),
(2, 'Casual', CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE - INTERVAL '4 days', 'Family function', 'Approved');
