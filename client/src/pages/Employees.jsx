import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import { 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  X, 
  Check, 
  UserPlus, 
  AlertCircle,
  Mail,
  Phone,
  Building2,
  BadgeCheck,
  CalendarDays,
  User,
  Wallet
} from 'lucide-react';

// ─────────────────────────────────────────────
//  EMPLOYEE SELF-PROFILE CARD (role = employee)
// ─────────────────────────────────────────────
const EmployeeProfileCard = ({ emp, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ phone: emp.phone || '', bank_account: emp.bank_account || '' });
  const [updating, setUpdating] = useState(false);

  const handleSave = async () => {
    setUpdating(true);
    await onUpdate(editForm);
    setUpdating(false);
    setIsEditing(false);
  };
  const joinDate = emp.joining_date ? new Date(emp.joining_date).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'long', day: 'numeric'
  }) : '—';

  const initials = `${emp.first_name?.[0] || ''}${emp.last_name?.[0] || ''}`.toUpperCase();

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Identity Card */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        {/* Top gradient accent */}
        <div className="h-2 bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />
        <div className="p-7 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar */}
          <div className="flex-shrink-0 h-20 w-20 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white text-2xl font-black shadow-xl shadow-brand-500/20 border-2 border-brand-400/20">
            {initials || <User className="h-8 w-8" />}
          </div>
          <div className="text-center sm:text-left">
            <h3 className="text-2xl font-bold text-white">{emp.first_name} {emp.last_name}</h3>
            <p className="text-brand-400 font-semibold mt-0.5">{emp.designation}</p>
            <p className="text-slate-400 text-sm mt-1">{emp.department}</p>
            <span className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              emp.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
            }`}>
              <span className={`h-1.5 w-1.5 rounded-full ${emp.status === 'Active' ? 'bg-emerald-400' : 'bg-red-400'}`} />
              {emp.status}
            </span>
          </div>
        </div>
      </div>

      {/* Detail Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailCard icon={<BadgeCheck className="h-4 w-4 text-brand-400" />} label="Employee ID" value={emp.employee_code} mono />
        <DetailCard icon={<Mail className="h-4 w-4 text-indigo-400" />} label="Campus Email" value={emp.email} />
        <DetailCard icon={<Building2 className="h-4 w-4 text-amber-400" />} label="Department" value={emp.department} />
        <DetailCard icon={<CalendarDays className="h-4 w-4 text-purple-400" />} label="Date of Joining" value={joinDate} />
        <DetailCard icon={<User className="h-4 w-4 text-slate-400" />} label="Designation" value={emp.designation} />
        <DetailCard icon={<BadgeCheck className="h-4 w-4 text-emerald-400" />} label="Salary" value={`₹${parseFloat(emp.salary || 0).toLocaleString('en-IN')}`} />
        {!isEditing && <DetailCard icon={<Phone className="h-4 w-4 text-emerald-400" />} label="Phone" value={emp.phone || '—'} />}
        {!isEditing && <DetailCard icon={<Wallet className="h-4 w-4 text-sky-400" />} label="Bank Account" value={emp.bank_account || '—'} />}
      </div>

      {isEditing ? (
        <div className="glass-panel p-4 rounded-xl border border-brand-500/50 space-y-4 bg-brand-500/5">
          <h4 className="text-sm font-bold text-white mb-2">Update Contact & Bank Details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Phone Number</label>
              <input type="text" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500" value={editForm.phone} onChange={(e) => setEditForm({...editForm, phone: e.target.value})} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Bank Account</label>
              <input type="text" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500" value={editForm.bank_account} onChange={(e) => setEditForm({...editForm, bank_account: e.target.value})} />
            </div>
          </div>
          <div className="flex gap-2 justify-end mt-4">
            <button onClick={() => setIsEditing(false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">Cancel</button>
            <button onClick={handleSave} disabled={updating} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white transition-colors">{updating ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </div>
      ) : (
        <div className="flex justify-center mt-4">
          <button onClick={() => setIsEditing(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors">
            <Edit3 className="h-4 w-4" /> Edit Profile Details
          </button>
        </div>
      )}

      <p className="text-center text-xs text-slate-600 pt-2">
        Contact HR administration to update other profile information.
      </p>
    </div>
  );
};

const DetailCard = ({ icon, label, value, mono = false }) => (
  <div className="glass-panel rounded-xl border border-slate-900 p-4 flex items-start gap-3">
    <div className="mt-0.5 flex-shrink-0">{icon}</div>
    <div className="min-w-0">
      <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">{label}</p>
      <p className={`text-sm font-semibold text-slate-200 mt-0.5 truncate ${mono ? 'font-mono text-brand-400' : ''}`}>{value}</p>
    </div>
  </div>
);

// ─────────────────────────────────────────────
//  MAIN EMPLOYEES PAGE
// ─────────────────────────────────────────────
const Employees = () => {
  const { token, user } = useContext(AuthContext);
  const [employees, setEmployees] = useState([]);
  const [myProfile, setMyProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentEmployee, setCurrentEmployee] = useState(null);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  // Form states
  const [formData, setFormData] = useState({
    employee_code: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    department: 'Computer Science',
    designation: 'Assistant Professor',
    joining_date: new Date().toISOString().split('T')[0],
    salary: '',
    pan: '',
    aadhar: '',
    status: 'Active',
    create_login: false,
    password: ''
  });

  const departments = ['Computer Science', 'Electronics', 'Mechanical', 'Civil Engineering', 'Administration'];

  const defaultMockEmployees = [
    {
      id: 1, employee_code: 'EMP001', first_name: 'John', last_name: 'Doe',
      email: 'john.doe@college.edu', phone: '9876543210', department: 'Computer Science',
      designation: 'Assistant Professor', joining_date: '2023-01-15', salary: 75000.00, status: 'Active'
    },
    {
      id: 2, employee_code: 'EMP002', first_name: 'Jane', last_name: 'Smith',
      email: 'jane.smith@college.edu', phone: '9876543211', department: 'Electronics',
      designation: 'Professor', joining_date: '2021-06-10', salary: 120000.00, status: 'Active'
    }
  ];

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        if (user?.role === 'employee') {
          // Server returns only this employee's record
          setMyProfile(data[0] || null);
        } else {
          setEmployees(data);
        }
      } else {
        throw new Error('API failed');
      }
    } catch (err) {
      console.warn('Employees GET failed. Falling back to client-side storage...');
      const saved = localStorage.getItem('hrms_employees_mock');
      const all = saved ? JSON.parse(saved) : defaultMockEmployees;
      if (user?.role === 'employee') {
        const mine = all.find(e => e.email === user?.email) || all[0] || null;
        setMyProfile(mine);
      } else {
        setEmployees(all.length > 0 ? all : defaultMockEmployees);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [token]);

  const saveLocalMock = (updatedList) => {
    setEmployees(updatedList);
    localStorage.setItem('hrms_employees_mock', JSON.stringify(updatedList));
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const resetForm = () => {
    setFormData({
      employee_code: '', first_name: '', last_name: '', email: '', phone: '',
      department: 'Computer Science', designation: 'Assistant Professor',
      joining_date: new Date().toISOString().split('T')[0],
      salary: '', pan: '', aadhar: '', status: 'Active', create_login: false, password: ''
    });
    setError('');
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (response.ok) {
        setIsAddModalOpen(false);
        resetForm();
        fetchEmployees();
      } else {
        setError(data.error || 'Failed to save employee profile.');
      }
    } catch (err) {
      const newEmp = { id: Date.now(), ...formData, salary: parseFloat(formData.salary) || 0 };
      const updated = [...employees, newEmp];
      saveLocalMock(updated);
      setIsAddModalOpen(false);
      resetForm();
    }
  };

  const handleEditClick = (emp) => {
    setCurrentEmployee(emp);
    setFormData({ ...emp, salary: emp.salary.toString(), create_login: false, password: '' });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch(`/api/employees/${currentEmployee.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (response.ok) {
        setIsEditModalOpen(false);
        resetForm();
        fetchEmployees();
      } else {
        setError(data.error || 'Failed to update employee profile.');
      }
    } catch (err) {
      const updated = employees.map(emp =>
        emp.id === currentEmployee.id ? { ...emp, ...formData, salary: parseFloat(formData.salary) || 0 } : emp
      );
      saveLocalMock(updated);
      setIsEditModalOpen(false);
      resetForm();
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you absolutely sure you want to delete this employee profile?')) return;
    try {
      const response = await fetch(`/api/employees/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        fetchEmployees();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete employee profile.');
      }
    } catch (err) {
      const updated = employees.filter(emp => emp.id !== id);
      saveLocalMock(updated);
    }
  };

  const filteredEmployees = employees.filter(emp => {
    const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
    const searchMatch = fullName.includes(search.toLowerCase()) ||
                        emp.employee_code.toLowerCase().includes(search.toLowerCase()) ||
                        emp.designation.toLowerCase().includes(search.toLowerCase());
    const deptMatch = deptFilter === 'All' || emp.department === deptFilter;
    return searchMatch && deptMatch;
  });

  // ── EMPLOYEE ROLE VIEW ──
  if (!isAdmin) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="border-b border-slate-900 pb-5">
          <h2 className="text-2xl font-bold tracking-tight text-white">My Profile</h2>
          <p className="text-sm text-slate-400 mt-1">Your personal faculty profile and employment details.</p>
        </div>
        {loading ? (
          <div className="flex h-[35vh] items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-brand-500 border-t-transparent" />
          </div>
        ) : myProfile ? (
          <EmployeeProfileCard 
            emp={myProfile} 
            onUpdate={async (updates) => {
              try {
                const res = await fetch(`/api/employees/${myProfile.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                  body: JSON.stringify(updates)
                });
                if (res.ok) {
                  fetchEmployees();
                } else {
                  alert('Failed to update profile');
                }
              } catch (err) {
                alert('Network error updating profile');
              }
            }} 
          />
        ) : (
          <div className="text-center py-16 text-slate-500">
            <User className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No employee profile is linked to your account.</p>
            <p className="text-xs mt-1">Please contact your HR administrator.</p>
          </div>
        )}
      </div>
    );
  }

  // ── ADMIN ROLE VIEW ──
  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Employee Roster</h2>
          <p className="text-sm text-slate-400 mt-1">Add, update, and manage campus faculty and operational staff profiles.</p>
        </div>
        <button
          onClick={() => { resetForm(); setIsAddModalOpen(true); }}
          className="flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-lg shadow-brand-500/10 transition-all active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" /> Add Faculty Profile
        </button>
      </div>

      {/* Filters and Search Bar */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4 glass-panel p-4 rounded-xl border border-slate-900">
        <div className="relative md:col-span-2">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-5 w-5 text-slate-500" />
          </div>
          <input
            type="text"
            placeholder="Search by Name, Employee Code, or Title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input pl-10 bg-slate-950/40"
          />
        </div>
        <div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="form-input bg-slate-950/40"
          >
            <option value="All">All Departments</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Roster Table */}
      {loading ? (
        <div className="flex h-[35vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-brand-500 border-t-transparent" />
        </div>
      ) : (
        <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                  <th className="px-6 py-4">Faculty ID</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Department & Designation</th>
                  <th className="px-6 py-4">Salary</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-sm text-slate-500">
                      No faculty matching your filters was found.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                      <td className="px-6 py-4 font-mono font-medium text-brand-400">{emp.employee_code}</td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-100">{emp.first_name} {emp.last_name}</div>
                        <div className="text-xs text-slate-500">{emp.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-slate-100 font-medium">{emp.designation}</div>
                        <div className="text-xs text-slate-500">{emp.department}</div>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-300">
                        ₹{parseFloat(emp.salary).toLocaleString('en-IN')}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          emp.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${emp.status === 'Active' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                          {emp.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => handleEditClick(emp)}
                          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-all inline-flex items-center justify-center"
                          title="Edit profile"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(emp.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all inline-flex items-center justify-center"
                          title="Delete profile"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD EMP MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-2xl rounded-2xl border border-slate-800 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-5">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-brand-400" /> Create Faculty Profile
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-900 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm mb-5">
                <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: 'Employee ID (Code) *', name: 'employee_code', type: 'text', placeholder: 'e.g. EMP004', required: true },
                  { label: 'Campus Email *', name: 'email', type: 'email', placeholder: 'name@college.edu', required: true },
                  { label: 'First Name *', name: 'first_name', type: 'text', placeholder: 'Arthur', required: true },
                  { label: 'Last Name *', name: 'last_name', type: 'text', placeholder: 'Pendelton', required: true },
                  { label: 'Phone Contact', name: 'phone', type: 'text', placeholder: '9876543210' },
                  { label: 'Monthly Gross Salary (INR) *', name: 'salary', type: 'number', placeholder: '85000', required: true },
                  { label: 'Date of Joining *', name: 'joining_date', type: 'date', required: true },
                  { label: 'PAN Number', name: 'pan', type: 'text', placeholder: 'ABCDE1234Z' },
                  { label: 'Aadhar Number', name: 'aadhar', type: 'text', placeholder: '123456789012' },
                ].map(field => (
                  <div key={field.name}>
                    <label className="form-label">{field.label}</label>
                    <input
                      type={field.type}
                      name={field.name}
                      required={field.required}
                      value={formData[field.name]}
                      onChange={handleInputChange}
                      className="form-input"
                      placeholder={field.placeholder}
                    />
                  </div>
                ))}
                <div>
                  <label className="form-label">Designation *</label>
                  <input type="text" name="designation" required value={formData.designation} onChange={handleInputChange} className="form-input" placeholder="Associate Professor" />
                </div>
                <div>
                  <label className="form-label">Department *</label>
                  <select name="department" value={formData.department} onChange={handleInputChange} className="form-input">
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Status</label>
                  <select name="status" value={formData.status} onChange={handleInputChange} className="form-input">
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="border border-slate-900 bg-slate-950/40 p-4 rounded-xl space-y-3">
                <div className="flex items-center gap-2.5">
                  <input type="checkbox" id="create_login" name="create_login" checked={formData.create_login}
                    onChange={handleInputChange} className="h-4 w-4 rounded border-slate-800 bg-slate-900 text-brand-600 focus:ring-brand-500" />
                  <label htmlFor="create_login" className="text-sm font-semibold text-slate-200 cursor-pointer">
                    Issue portal password credentials
                  </label>
                </div>
                {formData.create_login && (
                  <div>
                    <label className="form-label">Credentials Password *</label>
                    <input type="password" name="password" required value={formData.password} onChange={handleInputChange} className="form-input" placeholder="••••••••" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-900 pt-4 mt-6">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white">
                  Cancel
                </button>
                <button type="submit" className="gradient-border-button px-5 py-2 text-sm font-semibold text-white shadow-lg">
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT EMP MODAL */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-2xl rounded-2xl border border-slate-800 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-5">
              <h3 className="text-lg font-bold text-white">Modify Faculty Profile</h3>
              <button onClick={() => setIsEditModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-900 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm mb-5">
                <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Employee ID (Code) *</label>
                  <input type="text" name="employee_code" required disabled value={formData.employee_code}
                    className="form-input opacity-60 bg-slate-900 cursor-not-allowed" />
                </div>
                <div>
                  <label className="form-label">Campus Email *</label>
                  <input type="email" name="email" required value={formData.email} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">First Name *</label>
                  <input type="text" name="first_name" required value={formData.first_name} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Last Name *</label>
                  <input type="text" name="last_name" required value={formData.last_name} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Phone Contact</label>
                  <input type="text" name="phone" value={formData.phone || ''} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Department *</label>
                  <select name="department" value={formData.department} onChange={handleInputChange} className="form-input">
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Designation *</label>
                  <input type="text" name="designation" required value={formData.designation} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Monthly Gross Salary (INR) *</label>
                  <input type="number" name="salary" required value={formData.salary} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Date of Joining *</label>
                  <input type="date" name="joining_date" required
                    value={formData.joining_date ? formData.joining_date.split('T')[0] : ''}
                    onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Status</label>
                  <select name="status" value={formData.status} onChange={handleInputChange} className="form-input">
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">PAN Number</label>
                  <input type="text" name="pan" value={formData.pan || ''} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Aadhar Number</label>
                  <input type="text" name="aadhar" value={formData.aadhar || ''} onChange={handleInputChange} className="form-input" />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-900 pt-4 mt-6">
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white">
                  Cancel
                </button>
                <button type="submit" className="gradient-border-button px-5 py-2 text-sm font-semibold text-white shadow-lg">
                  Update Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
