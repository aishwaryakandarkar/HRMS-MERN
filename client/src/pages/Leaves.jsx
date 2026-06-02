import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import { 
  FileSpreadsheet, 
  Plus, 
  X, 
  Check, 
  XSquare, 
  Clock,
  CalendarDays,
  FileText
} from 'lucide-react';

const Leaves = () => {
  const { token, user } = useContext(AuthContext);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    employee_id: '',
    leave_type: 'Sick',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    reason: ''
  });

  const defaultMockEmployees = [
    { id: 1, first_name: 'John', last_name: 'Doe', email: 'john.doe@college.edu' },
    { id: 2, first_name: 'Jane', last_name: 'Smith', email: 'jane.smith@college.edu' }
  ];

  const defaultMockLeaves = [
    {
      id: 1,
      employee_id: 1,
      first_name: 'John',
      last_name: 'Doe',
      employee_code: 'EMP001',
      department: 'Computer Science',
      leave_type: 'Sick',
      start_date: '2026-06-02',
      end_date: '2026-06-03',
      reason: 'Fever and medical rest',
      status: 'Pending',
      applied_at: new Date().toISOString()
    },
    {
      id: 2,
      employee_id: 2,
      first_name: 'Jane',
      last_name: 'Smith',
      employee_code: 'EMP002',
      department: 'Electronics',
      leave_type: 'Casual',
      start_date: '2026-05-26',
      end_date: '2026-05-27',
      reason: 'Family function',
      status: 'Approved',
      applied_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  const loadData = async () => {
    try {
      // 1. Fetch employees
      const empRes = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      let loadedEmployees = [];
      if (empRes.ok) {
        loadedEmployees = await empRes.json();
        setEmployees(loadedEmployees);
      }

      // 2. Fetch leaves
      const leavesRes = await fetch('/api/leaves', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (leavesRes.ok) {
        const leavesData = await leavesRes.json();
        // If employee, filter their leaves
        if (user?.role === 'employee') {
          const empProfile = loadedEmployees.find(e => e.email === user?.email);
          if (empProfile) {
            setLeaves(leavesData.filter(l => l.employee_id === empProfile.id));
          } else {
            setLeaves(leavesData);
          }
        } else {
          setLeaves(leavesData);
        }
      } else {
        throw new Error('API failed');
      }
    } catch (err) {
      console.warn('Leaves API failed. Using client-side storage mocks...');
      const savedEmployees = localStorage.getItem('hrms_employees_mock')
        ? JSON.parse(localStorage.getItem('hrms_employees_mock'))
        : defaultMockEmployees;
      setEmployees(savedEmployees);

      const savedLeaves = localStorage.getItem('hrms_leaves_mock')
        ? JSON.parse(localStorage.getItem('hrms_leaves_mock'))
        : defaultMockLeaves;

      if (user?.role === 'employee') {
        const empProfile = savedEmployees.find(e => e.email === user?.email);
        const targetEmpId = empProfile ? empProfile.id : 1;
        setLeaves(savedLeaves.filter(l => l.employee_id === targetEmpId));
      } else {
        setLeaves(savedLeaves);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const resetForm = () => {
    const empProfile = employees.find(e => e.email === user?.email);
    setFormData({
      employee_id: empProfile ? empProfile.id : '1',
      leave_type: 'Sick',
      start_date: new Date().toISOString().split('T')[0],
      end_date: new Date().toISOString().split('T')[0],
      reason: ''
    });
    setError('');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleApplyClick = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const empProfile = employees.find(e => e.email === user?.email);
    const targetEmpId = empProfile ? empProfile.id : 1;

    const payload = {
      ...formData,
      employee_id: targetEmpId
    };

    try {
      const response = await fetch('/api/leaves', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setIsModalOpen(false);
        loadData();
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to submit leave request.');
      }
    } catch (err) {
      // Mock submit local action
      const savedLeaves = localStorage.getItem('hrms_leaves_mock')
        ? JSON.parse(localStorage.getItem('hrms_leaves_mock'))
        : defaultMockLeaves;

      const targetEmp = employees.find(e => e.id === targetEmpId) || {
        first_name: 'Arthur',
        last_name: 'Pendelton',
        employee_code: 'ADM001',
        department: 'Administration'
      };

      const newLeave = {
        id: Date.now(),
        employee_id: targetEmpId,
        first_name: targetEmp.first_name,
        last_name: targetEmp.last_name,
        employee_code: targetEmp.employee_code,
        department: targetEmp.department,
        leave_type: formData.leave_type,
        start_date: formData.start_date,
        end_date: formData.end_date,
        reason: formData.reason,
        status: 'Pending',
        applied_at: new Date().toISOString()
      };

      const updated = [newLeave, ...savedLeaves];
      localStorage.setItem('hrms_leaves_mock', JSON.stringify(updated));
      setIsModalOpen(false);
      loadData();
    }
  };

  const handleApprovalAction = async (id, status) => {
    if (user?.role !== 'admin') {
      alert('Forbidden. Admin permissions required.');
      return;
    }

    try {
      const response = await fetch(`/api/leaves/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        loadData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update leave request status.');
      }
    } catch (err) {
      // Mock update local action
      const savedLeaves = localStorage.getItem('hrms_leaves_mock')
        ? JSON.parse(localStorage.getItem('hrms_leaves_mock'))
        : defaultMockLeaves;

      const updated = savedLeaves.map(l => 
        l.id === id ? { ...l, status, approved_by: user.id } : l
      );

      localStorage.setItem('hrms_leaves_mock', JSON.stringify(updated));
      loadData();
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Leave Management</h2>
          <p className="text-sm text-slate-400 mt-1">Review leave applications and submit vacation or sick leave requests.</p>
        </div>
        
        <button
          onClick={handleApplyClick}
          className="flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-lg shadow-brand-500/10 transition-all active:scale-[0.98]"
        >
          <Plus className="h-4.5 w-4.5" /> Submit Leave Request
        </button>
      </div>

      {/* Grid: Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-panel p-5 rounded-xl border border-slate-900">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Pending Requests</span>
          <span className="text-2xl font-extrabold text-amber-400 mt-1 block">
            {leaves.filter(l => l.status === 'Pending').length}
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider mt-2.5 flex items-center gap-1">
            <Clock className="h-3 w-3" /> Awaiting administrative audit
          </span>
        </div>
        <div className="glass-panel p-5 rounded-xl border border-slate-900">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Approved Applications</span>
          <span className="text-2xl font-extrabold text-emerald-400 mt-1 block">
            {leaves.filter(l => l.status === 'Approved').length}
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider mt-2.5 flex items-center gap-1">
            <CalendarDays className="h-3 w-3" /> Active calendar schedules modified
          </span>
        </div>
        <div className="glass-panel p-5 rounded-xl border border-slate-900">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Sick Leave Ratio</span>
          <span className="text-2xl font-extrabold text-indigo-400 mt-1 block">
            {Math.round((leaves.filter(l => l.leave_type === 'Sick').length / Math.max(1, leaves.length)) * 100)}%
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider mt-2.5 flex items-center gap-1">
            <FileText className="h-3 w-3" /> Medical ledger active
          </span>
        </div>
      </div>

      {/* Roster Leaves Table */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4.5 border-b border-slate-900 bg-slate-950/40 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-brand-400" />
          <h3 className="text-base font-semibold text-slate-200">
            {user?.role === 'admin' ? 'Campus Leave Applications Ledger' : 'My Personal Leave Applications'}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                <th className="px-6 py-4">Faculty ID</th>
                <th className="px-6 py-4">Staff Member</th>
                <th className="px-6 py-4">Type & Schedule</th>
                <th className="px-6 py-4">Reason Statement</th>
                <th className="px-6 py-4">Status</th>
                {user?.role === 'admin' && <th className="px-6 py-4 text-right">Review Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {loading ? (
                <tr>
                  <td colSpan={user?.role === 'admin' ? 6 : 5} className="text-center py-8">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent mx-auto"></div>
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={user?.role === 'admin' ? 6 : 5} className="text-center py-10 text-sm text-slate-500">
                    No leave requests found in database ledger.
                  </td>
                </tr>
              ) : (
                leaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                    <td className="px-6 py-4.5 font-mono font-medium text-brand-400">{leave.employee_code || 'EMP001'}</td>
                    <td className="px-6 py-4.5">
                      <div className="font-semibold text-slate-100">{leave.first_name} {leave.last_name}</div>
                      <div className="text-xs text-slate-500">{leave.department || 'Academic'}</div>
                    </td>
                    <td className="px-6 py-4.5">
                      <div className="text-slate-100 font-semibold">{leave.leave_type} Leave</div>
                      <div className="text-xs text-slate-500 font-medium">
                        {new Date(leave.start_date).toLocaleDateString()} - {new Date(leave.end_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4.5 text-slate-300 max-w-xs truncate" title={leave.reason}>
                      {leave.reason}
                    </td>
                    <td className="px-6 py-4.5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        leave.status === 'Approved'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : leave.status === 'Rejected'
                          ? 'bg-rose-500/10 text-rose-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {leave.status}
                      </span>
                    </td>
                    {user?.role === 'admin' && (
                      <td className="px-6 py-4.5 text-right space-x-1 whitespace-nowrap">
                        {leave.status === 'Pending' ? (
                          <>
                            <button
                              onClick={() => handleApprovalAction(leave.id, 'Approved')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all inline-flex items-center justify-center"
                              title="Approve leave request"
                            >
                              <Check className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleApprovalAction(leave.id, 'Rejected')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all inline-flex items-center justify-center"
                              title="Reject leave request"
                            >
                              <XSquare className="h-5 w-5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500 italic">Audited</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================
          APPLY LEAVE MODAL DIALOG
      ======================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-lg rounded-2xl border border-slate-800 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-5">
              <h3 className="text-lg font-bold text-white">Apply for Leave Schedule</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-900 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm mb-5">
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Leave Category Type *</label>
                <select
                  name="leave_type"
                  value={formData.leave_type}
                  onChange={handleInputChange}
                  className="form-input"
                >
                  <option value="Sick">Sick Leave (Medical rest)</option>
                  <option value="Casual">Casual Leave (Short vacation)</option>
                  <option value="Earned">Earned Leave (Accrued holidays)</option>
                  <option value="Maternity">Maternity Leave</option>
                  <option value="LOP">Loss of Pay (Unpaid absences)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Start Date *</label>
                  <input
                    type="date"
                    name="start_date"
                    required
                    value={formData.start_date}
                    onChange={handleInputChange}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">End Date *</label>
                  <input
                    type="date"
                    name="end_date"
                    required
                    value={formData.end_date}
                    onChange={handleInputChange}
                    className="form-input"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Justification Statement *</label>
                <textarea
                  name="reason"
                  required
                  rows={3}
                  value={formData.reason}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="Explain the detailed reason for your leave request..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-900 pt-4 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="gradient-border-button px-5 py-2 text-sm font-semibold text-white shadow-lg"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Leaves;
