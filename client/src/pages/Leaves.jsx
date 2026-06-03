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
  FileText,
  Umbrella,
  TrendingDown,
  CircleDot,
  Download
} from 'lucide-react';

// ─────────────────────────────────────────────
//  LEAVE BALANCE CARD (for employee role)
// ─────────────────────────────────────────────
const LeaveBalanceCard = ({ balances, loading }) => {
  if (loading || !balances) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="glass-panel rounded-xl border border-slate-900 p-4 animate-pulse">
            <div className="h-4 w-12 bg-slate-800 rounded mb-2" />
            <div className="h-6 w-20 bg-slate-800 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {balances.map((bal) => {
        const remaining = bal.remaining_leaves;
        const total = bal.total_leaves;
        const used = bal.used_leaves;
        const pct = Math.min(100, Math.round((used / Math.max(1, total)) * 100));

        return (
          <div key={bal.leave_type} className="glass-panel rounded-xl border border-slate-900 bg-slate-950/20 p-4 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-brand-600 to-indigo-500" />
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm font-extrabold text-brand-400">{bal.leave_type}</span>
                <span className="text-[10px] text-slate-500 font-semibold uppercase">{bal.leave_type === 'LOP' ? 'Loss of Pay' : 'Leaves'}</span>
              </div>
              <p className="text-xl font-black text-slate-200 tracking-tight">
                {bal.leave_type === 'LOP' ? `${used} Days Used` : `${remaining} / ${total}`}
              </p>
              <p className="text-[10px] text-slate-500 font-semibold mt-1">
                {bal.leave_type === 'LOP' ? 'Unlimited' : `${remaining} remaining`}
              </p>
            </div>
            
            {bal.leave_type !== 'LOP' && (
              <div className="mt-3">
                <div className="h-1 bg-slate-850 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${
                      pct > 80 ? 'bg-rose-500' : pct > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`} 
                    style={{ width: `${pct}%` }} 
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ─────────────────────────────────────────────
//  MAIN LEAVES PAGE
// ─────────────────────────────────────────────
const Leaves = () => {
  const { token, user } = useContext(AuthContext);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [leaveBalance, setLeaveBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);

  const [formData, setFormData] = useState({
    employee_id: '',
    leave_type: 'CL',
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
      id: 1, employee_id: 1, first_name: 'John', last_name: 'Doe',
      employee_code: 'EMP001', department: 'Computer Science',
      leave_type: 'Sick', start_date: '2026-06-02', end_date: '2026-06-03',
      reason: 'Fever and medical rest', status: 'Pending', applied_at: new Date().toISOString()
    },
    {
      id: 2, employee_id: 2, first_name: 'Jane', last_name: 'Smith',
      employee_code: 'EMP002', department: 'Electronics',
      leave_type: 'Casual', start_date: '2026-05-26', end_date: '2026-05-27',
      reason: 'Family function', status: 'Approved',
      applied_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  const fetchLeaveBalance = async (employeeId) => {
    if (!employeeId) return;
    setBalanceLoading(true);
    try {
      const res = await fetch(`/api/leaves/balance/${employeeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLeaveBalance(data);
      } else {
        setLeaveBalance([
          { leave_type: 'CL', total_leaves: 12, used_leaves: 0, remaining_leaves: 12 },
          { leave_type: 'SL', total_leaves: 15, used_leaves: 0, remaining_leaves: 15 },
          { leave_type: 'EL', total_leaves: 15, used_leaves: 0, remaining_leaves: 15 },
          { leave_type: 'ML', total_leaves: user?.gender === 'Female' ? 90 : 0, used_leaves: 0, remaining_leaves: user?.gender === 'Female' ? 90 : 0 },
          { leave_type: 'PL', total_leaves: 3, used_leaves: 0, remaining_leaves: 3 },
          { leave_type: 'LOP', total_leaves: 999, used_leaves: 0, remaining_leaves: 999 }
        ]);
      }
    } catch {
      setLeaveBalance([
        { leave_type: 'CL', total_leaves: 12, used_leaves: 0, remaining_leaves: 12 },
        { leave_type: 'SL', total_leaves: 15, used_leaves: 0, remaining_leaves: 15 },
        { leave_type: 'EL', total_leaves: 15, used_leaves: 0, remaining_leaves: 15 },
        { leave_type: 'ML', total_leaves: user?.gender === 'Female' ? 90 : 0, used_leaves: 0, remaining_leaves: user?.gender === 'Female' ? 90 : 0 },
        { leave_type: 'PL', total_leaves: 3, used_leaves: 0, remaining_leaves: 3 },
        { leave_type: 'LOP', total_leaves: 999, used_leaves: 0, remaining_leaves: 999 }
      ]);
    } finally {
      setBalanceLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch employees (server returns only own record for employees)
      const empRes = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      let loadedEmployees = [];
      if (empRes.ok) {
        loadedEmployees = await empRes.json();
        setEmployees(loadedEmployees);
      }

      // Fetch leaves (server enforces role-based filtering)
      const leavesRes = await fetch('/api/leaves', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (leavesRes.ok) {
        const leavesData = await leavesRes.json();
        setLeaves(leavesData);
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

      // For employees, filter locally as fallback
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

  // Fetch balance after leaves load (for employee role)
  useEffect(() => {
    if (user?.role === 'employee' && user?.employeeId) {
      fetchLeaveBalance(user.employeeId);
    }
  }, [leaves, user]);

  const resetForm = () => {
    const targetId = user?.employeeId || '';
    setFormData({
      employee_id: targetId,
      leave_type: 'CL',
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

    const targetEmpId = user?.employeeId || (employees.find(e => e.email === user?.email)?.id) || 1;

    const payload = { ...formData, employee_id: targetEmpId };

    try {
      const response = await fetch('/api/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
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
      const savedLeaves = localStorage.getItem('hrms_leaves_mock')
        ? JSON.parse(localStorage.getItem('hrms_leaves_mock'))
        : defaultMockLeaves;

      const targetEmp = employees.find(e => e.id === targetEmpId) || {
        first_name: 'Faculty', last_name: 'Member', employee_code: 'EMP001', department: 'Administration'
      };

      const newLeave = {
        id: Date.now(), employee_id: targetEmpId,
        first_name: targetEmp.first_name, last_name: targetEmp.last_name,
        employee_code: targetEmp.employee_code, department: targetEmp.department,
        leave_type: formData.leave_type, start_date: formData.start_date,
        end_date: formData.end_date, reason: formData.reason,
        status: 'Pending', applied_at: new Date().toISOString()
      };

      const updated = [newLeave, ...savedLeaves];
      localStorage.setItem('hrms_leaves_mock', JSON.stringify(updated));
      setIsModalOpen(false);
      loadData();
    }
  };

  const handleApprovalAction = async (id, status) => {
    try {
      const response = await fetch(`/api/leaves/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        loadData();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update leave request status.');
      }
    } catch (err) {
      const savedLeaves = localStorage.getItem('hrms_leaves_mock')
        ? JSON.parse(localStorage.getItem('hrms_leaves_mock'))
        : defaultMockLeaves;
      const updated = savedLeaves.map(l => l.id === id ? { ...l, status } : l);
      localStorage.setItem('hrms_leaves_mock', JSON.stringify(updated));
      loadData();
    }
  };

  const isEmployee = user?.role === 'employee';

  const handleDownloadLeaveReport = async () => {
    try {
      const response = await fetch('/api/reports/leave-balances', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        alert('Failed to download report');
        return;
      }
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `Leave_Balances_Report.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error('Download error:', err);
      alert('Error downloading report.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Leave Management</h2>
          <p className="text-sm text-slate-400 mt-1">
            {isEmployee ? 'Track your leave balance and submit new leave requests.' : 'Review leave applications and manage faculty leave schedules.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!isEmployee && (
            <button
              onClick={handleDownloadLeaveReport}
              className="flex items-center gap-2 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 border border-brand-500/20 font-medium text-sm px-4 py-2.5 rounded-lg transition-all active:scale-[0.98]"
            >
              <Download className="h-4 w-4" /> Leave Report
            </button>
          )}
          <button
            onClick={handleApplyClick}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-lg shadow-brand-500/10 transition-all active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" /> Submit Leave Request
          </button>
        </div>
      </div>

      {/* ── Employee: Leave Balance Banner ── */}
      {isEmployee && (
        <LeaveBalanceCard balances={leaveBalance} loading={balanceLoading} />
      )}

      {/* ── Admin: Stats Cards ── */}
      {!isEmployee && (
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
      )}

      {/* ── Employee: Own personal leave stats ── */}
      {isEmployee && leaves.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-panel p-4 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Pending</span>
            <span className="text-xl font-extrabold text-amber-400 mt-1 block">{leaves.filter(l => l.status === 'Pending').length}</span>
          </div>
          <div className="glass-panel p-4 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Approved</span>
            <span className="text-xl font-extrabold text-emerald-400 mt-1 block">{leaves.filter(l => l.status === 'Approved').length}</span>
          </div>
          <div className="glass-panel p-4 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Rejected</span>
            <span className="text-xl font-extrabold text-rose-400 mt-1 block">{leaves.filter(l => l.status === 'Rejected').length}</span>
          </div>
        </div>
      )}

      {/* Leaves Table */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-brand-400" />
          <h3 className="text-base font-semibold text-slate-200">
            {isEmployee ? 'My Leave Applications' : 'Campus Leave Applications Ledger'}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                <th className="px-6 py-4">Faculty ID</th>
                <th className="px-6 py-4">Staff Member</th>
                <th className="px-6 py-4">Type & Schedule</th>
                <th className="px-6 py-4">Reason</th>
                <th className="px-6 py-4">Status</th>
                {!isEmployee && <th className="px-6 py-4 text-right">Review Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {loading ? (
                <tr>
                  <td colSpan={isEmployee ? 5 : 6} className="text-center py-8">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent mx-auto" />
                  </td>
                </tr>
              ) : leaves.length === 0 ? (
                <tr>
                  <td colSpan={isEmployee ? 5 : 6} className="text-center py-12 text-sm text-slate-500">
                    {isEmployee ? 'You have not submitted any leave requests yet.' : 'No leave requests found in the database ledger.'}
                  </td>
                </tr>
              ) : (
                leaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                    <td className="px-6 py-4 font-mono font-medium text-brand-400">{leave.employee_code || '—'}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-100">{leave.first_name} {leave.last_name}</div>
                      <div className="text-xs text-slate-500">{leave.department || 'Academic'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-100 font-semibold">{leave.leave_type} Leave</div>
                      <div className="text-xs text-slate-500 font-medium">
                        {new Date(leave.start_date).toLocaleDateString()} – {new Date(leave.end_date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-300 max-w-xs truncate" title={leave.reason}>{leave.reason}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        leave.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-400'
                        : leave.status === 'Rejected' ? 'bg-rose-500/10 text-rose-400'
                        : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        <CircleDot className="h-2.5 w-2.5" />
                        {leave.status}
                      </span>
                    </td>
                    {!isEmployee && (
                      <td className="px-6 py-4 text-right space-x-1 whitespace-nowrap">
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

      {/* APPLY LEAVE MODAL */}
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
                <select name="leave_type" value={formData.leave_type} onChange={handleInputChange} className="form-input">
                  <option value="CL">Casual Leave (CL)</option>
                  <option value="SL">Sick Leave (SL)</option>
                  <option value="EL">Earned Leave (EL)</option>
                  <option value="ML">Maternity Leave (ML)</option>
                  <option value="PL">Privilege Leave (PL)</option>
                  <option value="LOP">Loss of Pay (LOP)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Start Date *</label>
                  <input type="date" name="start_date" required value={formData.start_date} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">End Date *</label>
                  <input type="date" name="end_date" required value={formData.end_date} onChange={handleInputChange} className="form-input" />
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

              {/* Balance reminder */}
              {isEmployee && leaveBalance && Array.isArray(leaveBalance) && (
                <div className="px-3 py-2 rounded-lg bg-brand-500/10 border border-brand-500/20 text-xs text-brand-300">
                  You have <span className="font-bold text-brand-200">{
                    leaveBalance.find(b => b.leave_type === formData.leave_type)?.remaining_leaves ?? 0
                  }</span> leaves remaining for {formData.leave_type} out of {
                    leaveBalance.find(b => b.leave_type === formData.leave_type)?.total_leaves ?? 0
                  }.
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-900 pt-4 mt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white">
                  Cancel
                </button>
                <button type="submit" className="gradient-border-button px-5 py-2 text-sm font-semibold text-white shadow-lg">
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
