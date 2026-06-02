# College HRMS - Full Stack Faculty & Staff Portal

College HRMS is a modern, enterprise-grade Human Resource Management System customized for academic environments. Built with a high-fidelity dark aesthetic, it features robust statutory payroll tools, leave pipelines, and attendance aggregators.

## 🛠️ Technology Stack
* **Frontend**: React (Vite) + Tailwind CSS + Recharts + Lucide Icons + React Router v6
* **Backend**: Node.js + Express.js + PostgreSQL + JWT Authentication

---

## 📁 Directory Structure
```text
college-hrms/
├── schema.sql                  # Complete PostgreSQL database schemas
├── client/                     # Vite + React Frontend Application
│   ├── src/                    # Source pages & layouts
│   ├── package.json            # React bundle configurations
│   └── tailwind.config.js      # Custom theme palettes
└── server/                     # Node.js + Express Backend API
    ├── db.js                   # pg pool connections
    ├── server.js               # Main server listener
    └── routes/                 # Statutory & CRUD API routes
```

---

## ⚙️ Indian Statutory Payroll Rules Integrated
The payroll engine complies strictly with standard Indian statutory deductions:
1. **Provident Fund (EPF)**: Calculated as **12% of the Basic Salary** (Basic defaults to **50%** of the Gross Salary).
2. **Employee State Insurance (ESI)**: **0.75%** of the Gross Salary for employees earning $\le$ ₹21,000. Employer contribution of **3.25%** is added to CTC calculations.
3. **Professional Tax (PT)**: Custom slab rules for states (Maharashtra, Karnataka, Tamil Nadu, and general default of ₹200 for Gross > ₹15,000).
4. **Gratuity**: Standard formula: $\frac{15 \times \text{Basic Salary} \times \text{Years of Service}}{26}$. Calculated lump sum for employees with $\ge 5$ completed years.

---

## 🚀 Setting Up the Application

### Phase 1: Database Setup
1. Open your PostgreSQL terminal (or tool like pgAdmin / DBeaver).
2. Create a new database named `college_hrms`:
   ```sql
   CREATE DATABASE college_hrms;
   ```
3. Load the schemas and mock data by executing `schema.sql`:
   ```bash
   psql -U postgres -d college_hrms -f schema.sql
   ```

### Phase 2: Start the Backend Server
1. Navigate to the `server/` directory:
   ```bash
   cd server
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Review the environment configuration in the `.env` file. (The app is pre-configured with a default `.env` matching default local PostgreSQL settings).
4. Launch the server in development mode:
   ```bash
   npm run dev
   ```
   *The server runs on http://localhost:5000*

### Phase 3: Start the React Frontend
1. Navigate to the `client/` directory:
   ```bash
   cd ../client
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Launch the Vite dev server:
   ```bash
   npm run dev
   ```
   *The client app runs on http://localhost:3000*

---

## 🔑 Demo Access Credentials
The application is pre-seeded with two access levels:
* **Admin Access**:
  * Email: `admin@college.edu`
  * Password: `admin123`
  * *Privileges: Full employee profiles CRUD, leave approvals/rejections.*
  
* **Employee Access**:
  * Email: `john.doe@college.edu`
  * Password: `admin123`
  * *Privileges: Clock in/out terminal access, personal leave applications.*

*Offline Resilience*: In case PostgreSQL is not running locally, the React application includes built-in stateful local mock databases. If a server connection cannot be established, the client will fall back seamlessly to local storage, keeping the CRUD, clock-ins, leave submissions, and charts 100% operational!
