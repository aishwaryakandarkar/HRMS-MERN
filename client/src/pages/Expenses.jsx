import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import {
  Wallet,
  Plus,
  X,
  Check,
  XSquare,
  Clock,
  Calendar,
  AlertCircle,
  FileText,
  BadgeAlert,
  HelpCircle,
  Activity,
  IndianRupee
} from 'lucide-react';

const Expenses = () => {
  const { token, user } = useContext(AuthContext);
  const [expenses, setExpenses] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    employee_id: '',
    expense_date: new Date().toISOString().split('T')[0],
    category: 'Food',
    amount: '',
    description: '',
    receipt_note: ''
  });

  const isAdmin = user?.role === 'admin';

  const defaultMockExpenses = [
    {
      id: 1,
      employee_id: 2,
      first_name: 'Jane',
      last_name: 'Smith',
      employee_code: 'EMP002',
      department: 'Electronics',
      expense_date: '2026-05-28',
      category: 'Internet',
      amount: 1500.00,
      description: 'Monthly broadband internet reimbursement',
      receipt_note: 'Receipt attached on drive',
      status: 'Pending',
      submitted_at: new Date().toISOString()
    },
    {
      id: 2,
      employee_id: 1,
      first_name: 'John',
      last_name: 'Doe',
      employee_code: 'EMP001',
      department: 'Computer Science',
      expense_date: '2026-05-20',
      category: 'Food',
      amount: 850.00,
      description: 'Catering dinner for department meeting',
      receipt_note: 'Bill ID: CS-MEET-982',
      status: 'Approved',
      submitted_at: new Date().toISOString()
    }
  ];

  const loadData = async () => {
    setLoading(true);
    try {
      // Get employees profile first to identify employee_id
      const empRes = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      let loadedEmployees = [];
      if (empRes.ok) {
        loadedEmployees = await empRes.json();
        setEmployees(loadedEmployees);
      }

      // Fetch expenses
      const expRes = await fetch('/api/expenses', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (expRes.ok) {
        const data = await expRes.json();
        setExpenses(data);
      } else {
        throw new Error('API failed');
      }
    } catch (err) {
      console.warn('Expenses API failed. Using client-side storage mocks...');
      const savedExpenses = localStorage.getItem('hrms_expenses_mock')
        ? JSON.parse(localStorage.getItem('hrms_expenses_mock'))
        : defaultMockExpenses;

      if (!isAdmin) {
        const myEmpId = user?.employeeId || 1;
        setExpenses(savedExpenses.filter(e => e.employee_id === myEmpId));
      } else {
        setExpenses(savedExpenses);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const resetForm = () => {
    const targetId = user?.employeeId || '';
    setFormData({
      employee_id: targetId,
      expense_date: new Date().toISOString().split('T')[0],
      category: 'Food',
      amount: '',
      description: '',
      receipt_note: ''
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

    const targetEmpId = user?.employeeId || (employees.find(emp => emp.email === user?.email)?.id) || 1;
    const payload = { ...formData, employee_id: targetEmpId, amount: parseFloat(formData.amount) };

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        setIsModalOpen(false);
        loadData();
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to submit expense claim.');
      }
    } catch (err) {
      const savedExpenses = localStorage.getItem('hrms_expenses_mock')
        ? JSON.parse(localStorage.getItem('hrms_expenses_mock'))
        : defaultMockExpenses;

      const targetEmp = employees.find(emp => emp.id === targetEmpId) || {
        first_name: 'Faculty', last_name: 'Member', employee_code: 'EMP001', department: 'Administration'
      };

      const newExpense = {
        id: Date.now(),
        employee_id: targetEmpId,
        first_name: targetEmp.first_name,
        last_name: targetEmp.last_name,
        employee_code: targetEmp.employee_code,
        department: targetEmp.department,
        expense_date: formData.expense_date,
        category: formData.category,
        amount: parseFloat(formData.amount),
        description: formData.description,
        receipt_note: formData.receipt_note,
        status: 'Pending',
        submitted_at: new Date().toISOString()
      };

      const updated = [newExpense, ...savedExpenses];
      localStorage.setItem('hrms_expenses_mock', JSON.stringify(updated));
      setIsModalOpen(false);
      loadData();
    }
  };

  const handleApprovalAction = async (id, action) => {
    try {
      const response = await fetch(`/api/expenses/${id}/${action}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        loadData();
      } else {
        const data = await response.json();
        alert(data.error || `Failed to ${action} claim.`);
      }
    } catch (err) {
      const savedExpenses = localStorage.getItem('hrms_expenses_mock')
        ? JSON.parse(localStorage.getItem('hrms_expenses_mock'))
        : defaultMockExpenses;

      const updated = savedExpenses.map(ex =>
        ex.id === id ? { ...ex, status: action === 'approve' ? 'Approved' : 'Rejected' } : ex
      );
      localStorage.setItem('hrms_expenses_mock', JSON.stringify(updated));
      loadData();
    }
  };

  // Computations
  const pendingClaims = expenses.filter(e => e.status === 'Pending');
  const totalPendingAmount = pendingClaims.reduce((sum, e) => sum + parseFloat(e.amount), 0);

  const approvedClaims = expenses.filter(e => e.status === 'Approved');
  const totalApprovedAmount = approvedClaims.reduce((sum, e) => sum + parseFloat(e.amount), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-900 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Expense Claims Management</h2>
          <p className="text-sm text-slate-400 mt-1">
            {isAdmin
              ? 'Review and authorize or reject pending institutional expense claims.'
              : 'Submit new reimbursement claims and track their approval progress.'}
          </p>
        </div>
        {!isAdmin && (
          <button
            onClick={handleApplyClick}
            className="flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-lg shadow-brand-500/10 transition-all active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" /> Submit Expense Claim
          </button>
        )}
      </div>

      {/* Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-panel p-5 rounded-xl border border-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Pending Claims</span>
            <span className="text-2xl font-extrabold text-amber-400 mt-1 block">
              ₹{totalPendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">{pendingClaims.length} requests awaiting audit</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-400 font-medium">
            <Clock className="h-4 w-4" /> Pending Approval Cycle
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Authorized Claims</span>
            <span className="text-2xl font-extrabold text-emerald-400 mt-1 block">
              ₹{totalApprovedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-slate-400 mt-1 block">{approvedClaims.length} authorized items</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
            <Check className="h-4 w-4" /> Paid or approved reimbursement
          </div>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Claim Volume Rate</span>
            <span className="text-2xl font-extrabold text-indigo-400 mt-1 block">
              {expenses.length} Total
            </span>
            <span className="text-xs text-slate-400 mt-1 block">Institutional accounting ledger size</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-indigo-400 font-medium">
            <Activity className="h-4 w-4" /> Audit ledger active
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex items-center gap-2">
          <Wallet className="h-5 w-5 text-brand-400" />
          <h3 className="text-base font-semibold text-slate-200">
            {isAdmin ? 'All Faculty Reimbursement Ledger' : 'My Submitted Expense Claims'}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                {isAdmin && <th className="px-6 py-4">Faculty</th>}
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4">Amount (INR)</th>
                <th className="px-6 py-4">Receipt/Notes</th>
                <th className="px-6 py-4">Status</th>
                {isAdmin && <th className="px-6 py-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6} className="text-center py-8">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent mx-auto" />
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6} className="text-center py-12 text-sm text-slate-500">
                    No expense claims logged.
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                    {isAdmin && (
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-100">{ex.first_name} {ex.last_name}</div>
                        <div className="text-xs text-brand-400 font-mono">{ex.employee_code}</div>
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap text-slate-300 font-medium">
                      {new Date(ex.expense_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-slate-300 font-semibold">{ex.category}</td>
                    <td className="px-6 py-4 text-slate-400 max-w-xs truncate" title={ex.description}>{ex.description}</td>
                    <td className="px-6 py-4 whitespace-nowrap font-mono font-bold text-slate-100">
                      ₹{parseFloat(ex.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-4 text-slate-400 italic text-xs">{ex.receipt_note || 'None'}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        ex.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-400'
                        : ex.status === 'Rejected' ? 'bg-rose-500/10 text-rose-400'
                        : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {ex.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-6 py-4 text-right space-x-1 whitespace-nowrap">
                        {ex.status === 'Pending' ? (
                          <>
                            <button
                              onClick={() => handleApprovalAction(ex.id, 'approve')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all inline-flex items-center justify-center"
                              title="Approve claim"
                            >
                              <Check className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleApprovalAction(ex.id, 'reject')}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all inline-flex items-center justify-center"
                              title="Reject claim"
                            >
                              <XSquare className="h-5 w-5" />
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500 italic">Settled</span>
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

      {/* NEW CLAIM SUBMISSION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-lg rounded-2xl border border-slate-800 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-5">
              <h3 className="text-lg font-bold text-white">Log New Expense Claim</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-900 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm mb-5">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Expense Date *</label>
                  <input type="date" name="expense_date" required value={formData.expense_date} onChange={handleInputChange} className="form-input" />
                </div>
                <div>
                  <label className="form-label">Expense Category *</label>
                  <select name="category" value={formData.category} onChange={handleInputChange} className="form-input">
                    <option value="Food">Food & Catering</option>
                    <option value="Personal Mileage">Personal Mileage</option>
                    <option value="Transport">Transport & Public Travel</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                    <option value="Telephone">Telephone Allowance</option>
                    <option value="Internet">Internet/Wi-Fi Reimbursement</option>
                    <option value="Other">Other Expenses</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Claim Amount (INR) *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <IndianRupee className="h-4 w-4" />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    name="amount"
                    required
                    value={formData.amount}
                    onChange={handleInputChange}
                    className="form-input pl-10"
                    placeholder="Enter amount (e.g. 1500.50)"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Expense Description *</label>
                <textarea
                  name="description"
                  required
                  rows={3}
                  value={formData.description}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="Provide detailed description of the expense..."
                />
              </div>

              <div>
                <label className="form-label">Receipt note / reference link (Optional)</label>
                <input
                  type="text"
                  name="receipt_note"
                  value={formData.receipt_note}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="Receipt ID, file link, drive url, etc..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-900 pt-4 mt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white">
                  Cancel
                </button>
                <button type="submit" className="gradient-border-button px-5 py-2 text-sm font-semibold text-white shadow-lg">
                  Submit Claim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Expenses;
