const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Create connection pool
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'college_hrms',
  password: process.env.DB_PASSWORD || 'postgres',
  port: process.env.DB_PORT || 5432,
});

let isMockMode = false;

// STATEFUL IN-MEMORY MOCK DATABASE
// Generate runtime bcrypt hashes for mock users so the demo password is deterministic
const mockPassword = process.env.MOCK_ADMIN_PASSWORD || 'admin123';
const mockHashed = bcrypt.hashSync(mockPassword, 10);
const mockUsers = [
  { id: 1, email: 'admin@college.edu', password_hash: mockHashed, role: 'admin' },
  { id: 2, email: 'john.doe@college.edu', password_hash: mockHashed, role: 'employee' },
  { id: 3, email: 'jane.smith@college.edu', password_hash: mockHashed, role: 'employee' }
];

const mockEmployees = [
  {
    id: 1,
    user_id: 2,
    employee_code: 'EMP001',
    first_name: 'John',
    last_name: 'Doe',
    email: 'john.doe@college.edu',
    phone: '9876543210',
    department: 'Computer Science',
    designation: 'Assistant Professor',
    joining_date: '2023-01-15',
    salary: 75000.00,
    pan: 'ABCDE1234F',
    aadhar: '123456789012',
    status: 'Active'
  },
  {
    id: 2,
    user_id: 3,
    employee_code: 'EMP002',
    first_name: 'Jane',
    last_name: 'Smith',
    email: 'jane.smith@college.edu',
    phone: '9876543211',
    department: 'Electronics',
    designation: 'Professor',
    joining_date: '2021-06-10',
    salary: 120000.00,
    pan: 'WXYZR9876G',
    aadhar: '987654321098',
    status: 'Active'
  }
];

const mockAttendance = [
  {
    id: 1,
    employee_id: 1,
    date: new Date().toISOString().split('T')[0],
    clock_in: '09:00:00',
    clock_out: '17:00:00',
    status: 'Present'
  },
  {
    id: 2,
    employee_id: 2,
    date: new Date().toISOString().split('T')[0],
    clock_in: '09:45:00',
    clock_out: null,
    status: 'Late'
  }
];

const mockLeaves = [
  {
    id: 1,
    employee_id: 1,
    leave_type: 'Sick',
    start_date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    reason: 'Fever and medical rest',
    status: 'Pending',
    applied_at: new Date().toISOString(),
    approved_by: null
  },
  {
    id: 2,
    employee_id: 2,
    leave_type: 'Casual',
    start_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end_date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    reason: 'Family function',
    status: 'Approved',
    applied_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    approved_by: 1
  }
];

// Test connection on startup to determine mock status
pool.connect((err, client, release) => {
  if (err) {
    isMockMode = true;
    console.log('\n======================================================');
    console.log('WARNING: PostgreSQL Connection Failed! Port 5432 refused connection.');
    console.log('Backend server is automatically switching to stateful MEMORY MOCK MODE.');
    console.log('All login, CRUD, leave & attendance APIs are 100% operational in-memory.');
    console.log('======================================================\n');
  } else {
    console.log('Successfully connected to PostgreSQL!');
    release();
  }
});

// QUERY INTERCEPTOR AND MOCK ENGINE
const mockQuery = (text, params = []) => {
  const queryUpper = text.toUpperCase();

  // --- USERS TABLE QUERIES ---
  if (queryUpper.includes('FROM USERS WHERE EMAIL =')) {
    const email = params[0];
    const user = mockUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    return { rows: user ? [user] : [] };
  }
  
  if (queryUpper.includes('INSERT INTO USERS')) {
    const [email, password_hash, role] = params;
    const newUser = { id: mockUsers.length + 1, email, password_hash, role };
    mockUsers.push(newUser);
    return { rows: [newUser] };
  }

  // --- EMPLOYEES TABLE QUERIES ---
  if (queryUpper.includes('FROM EMPLOYEES WHERE USER_ID =')) {
    const userId = params[0];
    const emp = mockEmployees.find(e => e.user_id === userId);
    return { rows: emp ? [emp] : [] };
  }

  if (queryUpper.includes('SELECT E.*, U.EMAIL AS USER_EMAIL')) {
    const list = mockEmployees.map(e => {
      const u = mockUsers.find(usr => usr.id === e.user_id) || {};
      return { ...e, user_email: u.email || e.email, role: u.role || 'employee' };
    });
    return { rows: list };
  }

  if (queryUpper.includes('SELECT * FROM EMPLOYEES WHERE ID =')) {
    const empId = params[0];
    const emp = mockEmployees.find(e => e.id === empId);
    return { rows: emp ? [emp] : [] };
  }

  if (queryUpper.includes('SELECT * FROM EMPLOYEES WHERE EMPLOYEE_CODE =')) {
    const [code, email] = params;
    const matches = mockEmployees.filter(e => e.employee_code === code || e.email === email);
    return { rows: matches };
  }

  if (queryUpper.includes('INSERT INTO EMPLOYEES')) {
    const [userId, code, fName, lName, email, phone, dept, desig, joinDate, salary, pan, aadhar, status] = params;
    const newEmp = {
      id: mockEmployees.length + 1,
      user_id: userId,
      employee_code: code,
      first_name: fName,
      last_name: lName,
      email,
      phone,
      department: dept,
      designation: desig,
      joining_date: joinDate,
      salary: parseFloat(salary) || 0,
      pan,
      aadhar,
      status: status || 'Active'
    };
    mockEmployees.push(newEmp);
    return { rows: [newEmp] };
  }

  if (queryUpper.includes('UPDATE EMPLOYEES SET')) {
    const empId = params[params.length - 1]; // last param is WHERE id = $X
    const idx = mockEmployees.findIndex(e => e.id === parseInt(empId));
    if (idx !== -1) {
      mockEmployees[idx] = {
        ...mockEmployees[idx],
        first_name: params[0] || mockEmployees[idx].first_name,
        last_name: params[1] || mockEmployees[idx].last_name,
        email: params[2] || mockEmployees[idx].email,
        phone: params[3] !== undefined ? params[3] : mockEmployees[idx].phone,
        department: params[4] || mockEmployees[idx].department,
        designation: params[5] || mockEmployees[idx].designation,
        joining_date: params[6] || mockEmployees[idx].joining_date,
        salary: parseFloat(params[7]) || mockEmployees[idx].salary,
        pan: params[8] !== undefined ? params[8] : mockEmployees[idx].pan,
        aadhar: params[9] !== undefined ? params[9] : mockEmployees[idx].aadhar,
        status: params[10] || mockEmployees[idx].status,
      };
      return { rows: [mockEmployees[idx]] };
    }
    return { rows: [] };
  }

  if (queryUpper.includes('DELETE FROM EMPLOYEES')) {
    const empId = parseInt(params[0]);
    const idx = mockEmployees.findIndex(e => e.id === empId);
    if (idx !== -1) {
      const emp = mockEmployees[idx];
      mockEmployees.splice(idx, 1);
      if (emp.user_id) {
        const uIdx = mockUsers.findIndex(u => u.id === emp.user_id);
        if (uIdx !== -1) mockUsers.splice(uIdx, 1);
      }
    }
    return { rows: [] };
  }

  // --- ATTENDANCE TABLE QUERIES ---
  if (queryUpper.includes('FROM ATTENDANCE WHERE EMPLOYEE_ID =')) {
    const [empId, date] = params;
    const todayStr = date || new Date().toISOString().split('T')[0];
    const match = mockAttendance.find(a => a.employee_id === parseInt(empId) && a.date === todayStr);
    return { rows: match ? [match] : [] };
  }

  if (queryUpper.includes('INSERT INTO ATTENDANCE')) {
    const [empId, date, clockIn, clockOut, status] = params;
    const newAtt = {
      id: mockAttendance.length + 1,
      employee_id: parseInt(empId),
      date,
      clock_in: clockIn,
      clock_out: clockOut,
      status
    };
    mockAttendance.push(newAtt);
    return { rows: [newAtt] };
  }

  if (queryUpper.includes('UPDATE ATTENDANCE SET')) {
    const id = params[params.length - 1];
    const idx = mockAttendance.findIndex(a => a.id === parseInt(id));
    if (idx !== -1) {
      mockAttendance[idx] = {
        ...mockAttendance[idx],
        clock_out: params[0] || mockAttendance[idx].clock_out,
        status: params[1] || mockAttendance[idx].status
      };
      return { rows: [mockAttendance[idx]] };
    }
    return { rows: [] };
  }

  if (queryUpper.includes('SELECT A.*, E.FIRST_NAME')) {
    const dateParam = params[0] || new Date().toISOString().split('T')[0];
    const list = mockAttendance
      .filter(a => a.date === dateParam)
      .map(a => {
        const e = mockEmployees.find(emp => emp.id === a.employee_id) || {};
        return {
          ...a,
          first_name: e.first_name || 'Admin',
          last_name: e.last_name || 'Staff',
          employee_code: e.employee_code || 'EMP001',
          department: e.department || 'Administration'
        };
      });
    return { rows: list };
  }

  // --- LEAVES TABLE QUERIES ---
  if (queryUpper.includes('SELECT L.*, E.FIRST_NAME')) {
    const empId = params[0];
    let filtered = mockLeaves;
    if (empId) {
      filtered = mockLeaves.filter(l => l.employee_id === parseInt(empId));
    }
    const list = filtered.map(l => {
      const e = mockEmployees.find(emp => emp.id === l.employee_id) || {};
      const u = mockUsers.find(usr => usr.id === l.approved_by) || {};
      return {
        ...l,
        first_name: e.first_name || 'Admin',
        last_name: e.last_name || 'Professor',
        employee_code: e.employee_code || 'EMP001',
        department: e.department || 'Administration',
        approver_email: u.email || null
      };
    });
    return { rows: list };
  }

  if (queryUpper.includes('INSERT INTO LEAVES')) {
    const [empId, type, sDate, eDate, reason] = params;
    const newLeave = {
      id: mockLeaves.length + 1,
      employee_id: parseInt(empId),
      leave_type: type,
      start_date: sDate,
      end_date: eDate,
      reason,
      status: 'Pending',
      applied_at: new Date().toISOString(),
      approved_by: null
    };
    mockLeaves.push(newLeave);
    return { rows: [newLeave] };
  }

  if (queryUpper.includes('SELECT * FROM LEAVES WHERE ID =')) {
    const leaveId = params[0];
    const leave = mockLeaves.find(l => l.id === parseInt(leaveId));
    return { rows: leave ? [leave] : [] };
  }

  if (queryUpper.includes('UPDATE LEAVES SET')) {
    const id = params[params.length - 1];
    const idx = mockLeaves.findIndex(l => l.id === parseInt(id));
    if (idx !== -1) {
      mockLeaves[idx] = {
        ...mockLeaves[idx],
        status: params[0],
        approved_by: params[1]
      };
      return { rows: [mockLeaves[idx]] };
    }
    return { rows: [] };
  }

  // Fallback default
  return { rows: [] };
};

module.exports = {
  query: (text, params) => {
    if (isMockMode) {
      return Promise.resolve(mockQuery(text, params));
    }
    return pool.query(text, params);
  },
  pool,
};
