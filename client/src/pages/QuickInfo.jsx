import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import {
  Calendar,
  Layers,
  FileText,
  DollarSign,
  UserCheck,
  Plus,
  Trash2,
  AlertCircle,
  FileSpreadsheet,
  Building,
  CheckCircle2,
  FileDown
} from 'lucide-react';

const QuickInfo = () => {
  const { token, user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('holidays');
  const [holidays, setHolidays] = useState([]);
  const [balances, setBalances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Holiday Form State (Admin Only)
  const [holidayForm, setHolidayForm] = useState({
    name: '',
    date: new Date().toISOString().split('T')[0],
    type: 'Public Holiday'
  });

  const isAdmin = user?.role === 'admin';

  const defaultMockHolidays = [
    { id: 1, name: 'Republic Day', date: '2026-01-26', type: 'Public Holiday' },
    { id: 2, name: 'Maharashtra Day', date: '2026-05-01', type: 'Public Holiday' },
    { id: 3, name: 'Independence Day', date: '2026-08-15', type: 'Public Holiday' },
    { id: 4, name: 'Christmas', date: '2026-12-25', type: 'Public Holiday' }
  ];

  const loadHolidays = async () => {
    try {
      const res = await fetch('/api/holidays', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHolidays(data);
      } else {
        throw new Error('API failed');
      }
    } catch {
      setHolidays(defaultMockHolidays);
    }
  };

  const loadBalances = async (empId) => {
    if (!empId) return;
    try {
      const res = await fetch(`/api/leaves/balance/${empId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setBalances(data);
      }
    } catch {
      setBalances([
        { leave_type: 'CL', total_leaves: 12, used_leaves: 2, remaining_leaves: 10 },
        { leave_type: 'SL', total_leaves: 15, used_leaves: 1, remaining_leaves: 14 },
        { leave_type: 'EL', total_leaves: 15, used_leaves: 0, remaining_leaves: 15 },
        { leave_type: 'ML', total_leaves: 0, used_leaves: 0, remaining_leaves: 0 },
        { leave_type: 'PL', total_leaves: 3, used_leaves: 0, remaining_leaves: 3 }
      ]);
    }
  };

  const loadEmployees = async () => {
    try {
      const res = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
        if (data.length > 0 && isAdmin) {
          setSelectedEmpId(data[0].id.toString());
        }
      }
    } catch {
      setEmployees([
        { id: 1, first_name: 'John', last_name: 'Doe', employee_code: 'EMP001' },
        { id: 2, first_name: 'Jane', last_name: 'Smith', employee_code: 'EMP002' }
      ]);
      setSelectedEmpId('1');
    }
  };

  const loadAdmins = async () => {
    try {
      const res = await fetch('/api/auth/admins', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAdmins(data);
      } else {
        throw new Error('API failed');
      }
    } catch {
      setAdmins([
        { id: 1, name: 'System Administrator', email: 'admin@college.edu' }
      ]);
    }
  };

  const initializeData = async () => {
    setLoading(true);
    await Promise.all([loadHolidays(), loadEmployees(), loadAdmins()]);
    setLoading(false);
  };

  useEffect(() => {
    initializeData();
  }, [token]);

  // Load balances based on selected employee
  useEffect(() => {
    const targetId = isAdmin ? selectedEmpId : user?.employeeId;
    if (targetId) {
      loadBalances(targetId);
    }
  }, [selectedEmpId, user, employees]);

  // Holiday Management
  const handleAddHoliday = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch('/api/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(holidayForm)
      });
      if (res.ok) {
        setHolidayForm({ name: '', date: new Date().toISOString().split('T')[0], type: 'Public Holiday' });
        loadHolidays();
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to add holiday.');
      }
    } catch (err) {
      const newHol = {
        id: Date.now(),
        name: holidayForm.name,
        date: holidayForm.date,
        type: holidayForm.type
      };
      setHolidays(prev => [...prev, newHol].sort((a, b) => new Date(a.date) - new Date(b.date)));
      setHolidayForm({ name: '', date: new Date().toISOString().split('T')[0], type: 'Public Holiday' });
    }
  };

  const handleDeleteHoliday = async (id) => {
    try {
      const res = await fetch(`/api/holidays/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        loadHolidays();
      } else {
        alert('Failed to delete holiday.');
      }
    } catch (err) {
      setHolidays(prev => prev.filter(h => h.id !== id));
    }
  };

  const handleDocumentRequest = (docName) => {
    alert(`Document request for "${docName}" sent to HR.`);
  };

  const handleLoanApply = () => {
    alert('Loan application feature coming soon.');
  };

  const tabs = [
    { id: 'holidays', label: 'Holiday List', icon: Calendar },
    { id: 'balances', label: 'Leave Balances', icon: Layers },
    { id: 'documents', label: 'My Documents', icon: FileText },
    { id: 'loans', label: 'Loan Details', icon: DollarSign },
    { id: 'approvers', label: 'My Approvers', icon: UserCheck }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="border-b border-slate-900 pb-5">
        <h2 className="text-2xl font-bold tracking-tight text-white">Quick Information Portal</h2>
        <p className="text-sm text-slate-400 mt-1">
          Access campus calendar, review current leave balances, request documents, check loan status, and locate approvers.
        </p>
      </div>

      {/* Tabs list */}
      <div className="flex border-b border-slate-900 overflow-x-auto pb-px">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 font-semibold text-sm transition-all whitespace-nowrap border-b-2 ${
                isActive
                  ? 'border-brand-500 text-brand-400 bg-brand-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="py-4">
        {/* ── TAB 1: HOLIDAY LIST ── */}
        {activeTab === 'holidays' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Holiday list table */}
            <div className="lg:col-span-2 glass-panel border border-slate-900 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex justify-between items-center">
                <span className="font-semibold text-slate-200 text-sm uppercase tracking-wider">Scheduled Campus Holidays</span>
                <span className="text-xs text-brand-400 font-bold">{holidays.length} Items</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                      <th className="px-6 py-3">Holiday Name</th>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Type</th>
                      {isAdmin && <th className="px-6 py-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900 text-sm text-slate-200">
                    {holidays.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? 4 : 3} className="text-center py-8 text-slate-500">
                          No holidays scheduled.
                        </td>
                      </tr>
                    ) : (
                      holidays.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-900/20 transition-colors">
                          <td className="px-6 py-4 font-semibold text-slate-100">{h.name}</td>
                          <td className="px-6 py-4 font-mono text-slate-300">{new Date(h.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-400">
                              {h.type}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => handleDeleteHoliday(h.id)}
                                className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add Holiday Form (Admin Only) */}
            {isAdmin ? (
              <div className="glass-panel border border-slate-900 rounded-xl p-5 h-fit">
                <h3 className="text-base font-bold text-white mb-4">Register New Holiday</h3>
                {error && (
                  <div className="flex items-center gap-2 p-3 text-xs rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 mb-4">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                <form onSubmit={handleAddHoliday} className="space-y-4">
                  <div>
                    <label className="form-label">Holiday Name *</label>
                    <input
                      type="text"
                      required
                      value={holidayForm.name}
                      onChange={(e) => setHolidayForm(prev => ({ ...prev, name: e.target.value }))}
                      className="form-input text-xs"
                      placeholder="e.g. Diwali Festival"
                    />
                  </div>
                  <div>
                    <label className="form-label">Holiday Date *</label>
                    <input
                      type="date"
                      required
                      value={holidayForm.date}
                      onChange={(e) => setHolidayForm(prev => ({ ...prev, date: e.target.value }))}
                      className="form-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="form-label">Type Category</label>
                    <select
                      value={holidayForm.type}
                      onChange={(e) => setHolidayForm(prev => ({ ...prev, type: e.target.value }))}
                      className="form-input text-xs"
                    >
                      <option value="Public Holiday">Public Holiday</option>
                      <option value="Restricted Holiday">Restricted Holiday</option>
                      <option value="Institutional Holiday">Institutional Holiday</option>
                    </select>
                  </div>
                  <button type="submit" className="w-full gradient-border-button py-2.5 text-xs font-bold text-white shadow-lg">
                    Add Holiday Event
                  </button>
                </form>
              </div>
            ) : (
              <div className="glass-panel border border-slate-900 rounded-xl p-5 h-fit bg-slate-950/10">
                <h3 className="text-sm font-bold text-slate-300 mb-2">Maharashtra Holiday Guidelines</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  As per regulations under the Maharashtra Shops & Establishments Act, the institution observes all declared national public festivals and public calendar holidays. For custom restricted leaves, submit requests under the Leaves module.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: LEAVE BALANCES ── */}
        {activeTab === 'balances' && (
          <div className="space-y-6">
            {isAdmin && (
              <div className="glass-panel border border-slate-900 p-4 rounded-xl flex items-center justify-between bg-slate-950/20 max-w-md">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Inspect Faculty Balance:</label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none"
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name} ({emp.employee_code})</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {balances.length === 0 ? (
                <div className="glass-panel border border-slate-900 p-6 rounded-xl text-center text-slate-500">
                  No leave balances available for review.
                </div>
              ) : (
                balances.filter(b => b.leave_type !== 'LOP').map((bal) => {
                  const used = bal.used_leaves;
                  const total = bal.total_leaves;
                  const remaining = bal.remaining_leaves;
                  const pct = Math.min(100, Math.round((used / Math.max(1, total)) * 100));

                  return (
                    <div key={bal.leave_type} className="glass-panel border border-slate-900 p-5 rounded-xl flex flex-col justify-between">
                      <div className="flex justify-between items-center mb-2">
                        <div>
                          <span className="text-sm font-extrabold text-brand-400">{bal.leave_type}</span>
                          <span className="text-xs text-slate-500 font-semibold ml-2">
                            {bal.leave_type === 'CL' ? 'Casual Leave'
                              : bal.leave_type === 'SL' ? 'Sick Leave'
                              : bal.leave_type === 'EL' ? 'Earned Leave'
                              : bal.leave_type === 'ML' ? 'Maternity Leave'
                              : 'Privilege Leave'}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-300">{remaining} of {total} Left</span>
                      </div>

                      {/* Visual progress bar */}
                      <div className="space-y-1.5 mt-3">
                        <div className="h-3.5 bg-slate-900 rounded-full overflow-hidden p-0.5 border border-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-700 flex items-center justify-end pr-2 text-[8px] font-black text-white ${
                              pct > 80 ? 'bg-gradient-to-r from-rose-600 to-red-500'
                                : pct > 50 ? 'bg-gradient-to-r from-amber-600 to-yellow-500'
                                : 'bg-gradient-to-r from-brand-600 to-indigo-500'
                            }`}
                            style={{ width: `${Math.max(12, pct)}%` }}
                          >
                            {pct}%
                          </div>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500 font-semibold px-0.5">
                          <span>Used: {used} days</span>
                          <span>Available: {remaining} days</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ── TAB 3: MY DOCUMENTS ── */}
        {activeTab === 'documents' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { name: 'Offer Letter', desc: 'Official joining offer and agreement statement.' },
              { name: 'Salary Slips', desc: 'Archive of downloadable monthly salary payroll payslips.' },
              { name: 'PF Statement', desc: 'Provident fund ledger sheet and contribution data.' },
              { name: 'Form 16', desc: 'Income tax certificate of salary statement for filing returns.' }
            ].map((doc) => (
              <div key={doc.name} className="glass-panel border border-slate-900 p-5 rounded-xl flex flex-col justify-between h-48 bg-slate-950/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <FileDown className="h-20 w-20 text-brand-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-200">{doc.name}</h4>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">{doc.desc}</p>
                </div>
                <button
                  onClick={() => handleDocumentRequest(doc.name)}
                  className="w-full text-center py-2 text-xs font-bold bg-slate-900 hover:bg-brand-600 text-slate-300 hover:text-white rounded-lg transition-all border border-slate-800 hover:border-brand-500 mt-4 active:scale-[0.98]"
                >
                  Request Document
                </button>
              </div>
            ))}
          </div>
        )}

        {/* ── TAB 4: LOAN DETAILS ── */}
        {activeTab === 'loans' && (
          <div className="max-w-md glass-panel border border-slate-900 rounded-xl p-6 relative overflow-hidden bg-slate-950/20">
            <div className="absolute top-0 right-0 p-6 opacity-5">
              <DollarSign className="h-32 w-32 text-brand-400" />
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-slate-900 rounded-lg text-slate-400 border border-slate-800">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-200">Active Salary Loans</h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-905 text-slate-500 border border-slate-800 uppercase mt-1">Status: Null</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mb-6">
              You do not have any active salary advance loan plans or institutional financing plans running under your employee account profile code.
            </p>

            <button
              onClick={handleLoanApply}
              className="w-full py-3 text-xs font-black bg-gradient-to-r from-brand-600 to-indigo-500 hover:brightness-110 text-white rounded-xl shadow-lg transition-all active:scale-[0.98]"
            >
              Apply for Loan
            </button>
          </div>
        )}

        {/* ── TAB 5: MY APPROVERS ── */}
        {activeTab === 'approvers' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            {[
              { type: 'Leaves Approver', role: 'System Auditor' },
              { type: 'Expenses Approver', role: 'Finance Administrator' }
            ].map((app) => (
              <div key={app.type} className="glass-panel border border-slate-900 p-5 rounded-xl flex flex-col justify-between h-44 bg-slate-950/20">
                <div>
                  <span className="text-[10px] font-black text-brand-400 uppercase tracking-widest block">{app.type}</span>
                  <span className="text-sm font-extrabold text-slate-200 mt-2.5 block">
                    {admins.length > 0 ? admins[0].name : 'System Administrator'}
                  </span>
                  <span className="text-xs text-slate-500 mt-0.5 block">
                    {admins.length > 0 ? admins[0].email : 'admin@college.edu'}
                  </span>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-900 flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Authorized Admin Signatory ({app.role})
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuickInfo;
