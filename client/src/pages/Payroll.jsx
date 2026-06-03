import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import { 
  Calculator, 
  IndianRupee, 
  TrendingUp, 
  ShieldAlert, 
  Sparkles,
  FileText,
  Building2,
  BadgeCheck,
  CalendarDays,
  Wallet,
  TrendingDown,
  CircleMinus,
  ArrowDownCircle,
  CreditCard,
  Printer,
  Download
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

// ─────────────────────────────────────────────
//  EMPLOYEE SALARY SLIP VIEW
// ─────────────────────────────────────────────
const SalarySlip = ({ token, user }) => {
  const [slipData, setSlipData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fmt = (val) => `₹${Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const fetchSalarySlip = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/payroll/mysalary', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSlipData(data);
      } else {
        const errData = await res.json();
        throw new Error(errData.error || 'Could not load salary slip.');
      }
    } catch (err) {
      // Offline fallback: compute from a sensible default
      const gross = 75000;
      const basic = gross * 0.50;
      const hra = gross * 0.20;
      const special = gross * 0.30;
      const epf = Math.round(basic * 0.12);
      const pt = gross > 15000 ? 200 : 0;
      const totalDed = epf + pt;
      const net = gross - totalDed;

      setSlipData({
        employee: {
          employee_code: user?.name || 'EMP001',
          name: user?.name || 'Faculty Member',
          designation: 'Faculty',
          department: 'Academic',
          joining_date: null,
          status: 'Active'
        },
        salary: {
          grossSalary: gross,
          earnings: { basicSalary: basic, hra, specialAllowance: special },
          deductions: { epfDeduction: epf, professionalTax: pt, totalDeductions: totalDed },
          netTakeHome: net
        }
      });
      setError('Live data unavailable — showing estimated salary structure.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalarySlip();
  }, [token]);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!slipData) return null;

  const { employee, salary } = slipData;
  const { grossSalary, earnings, deductions, netTakeHome } = salary;

  const earningsData = [
    { name: 'Basic', value: earnings.basicSalary, color: '#6366f1' },
    { name: 'HRA', value: earnings.hra, color: '#8b5cf6' },
    { name: 'Special', value: earnings.specialAllowance, color: '#a78bfa' },
  ];

  const month = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {error && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Salary Slip Card */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        {/* Header stripe */}
        <div className="h-2 bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />

        {/* Slip Header */}
        <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row justify-between gap-4 bg-gradient-to-r from-slate-900/60 to-brand-950/20">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <FileText className="h-4 w-4 text-brand-400" />
              <span className="text-xs font-bold text-brand-400 uppercase tracking-widest">Salary Slip</span>
            </div>
            <h3 className="text-xl font-black text-white">{employee.name}</h3>
            <p className="text-sm text-brand-300 font-semibold mt-0.5">{employee.designation}</p>
            <p className="text-xs text-slate-400">{employee.department}</p>
          </div>
          <div className="text-right space-y-1 text-xs text-slate-400">
            <div className="flex items-center justify-end gap-1.5">
              <BadgeCheck className="h-3.5 w-3.5 text-brand-400" />
              <span className="font-mono font-semibold text-brand-300">{employee.employee_code}</span>
            </div>
            <p>Pay Period: <span className="font-semibold text-slate-300">{month}</span></p>
            {employee.joining_date && (
              <p>DOJ: <span className="font-semibold text-slate-300">
                {new Date(employee.joining_date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
              </span></p>
            )}
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
              employee.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
            }`}>
              {employee.status}
            </span>
          </div>
        </div>

        {/* Earnings + Deductions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          {/* Earnings */}
          <div className="p-6 space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-4">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" /> Earnings
            </h4>
            <SlipRow label="Basic Salary (50%)" value={fmt(earnings.basicSalary)} highlight />
            <SlipRow label="House Rent Allowance — HRA (20%)" value={fmt(earnings.hra)} />
            <SlipRow label="Special Allowance (30%)" value={fmt(earnings.specialAllowance)} />
            <div className="border-t border-slate-800 pt-3 flex justify-between font-bold text-slate-200 text-sm">
              <span>Gross Salary</span>
              <span className="text-white">₹{Number(grossSalary).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Deductions */}
          <div className="p-6 space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-4">
              <ArrowDownCircle className="h-3.5 w-3.5 text-rose-400" /> Deductions
            </h4>
            <SlipRow label="EPF Deduction (12% of Basic)" value={fmt(deductions.epfDeduction)} negative />
            <SlipRow label="Professional Tax" value={fmt(deductions.professionalTax)} negative />
            <div className="border-t border-slate-800 pt-3 flex justify-between font-bold text-sm">
              <span className="text-slate-200">Total Deductions</span>
              <span className="text-rose-400">−₹{Number(deductions.totalDeductions).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Net Take-Home Banner */}
        <div className="p-6 border-t border-slate-800 bg-gradient-to-r from-brand-950/40 to-indigo-950/30">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <Sparkles className="h-4 w-4 text-brand-400" />
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Net Take-Home Salary</span>
              </div>
              <p className="text-4xl font-black text-white">
                ₹{Number(netTakeHome).toLocaleString('en-IN')}
                <span className="text-sm text-slate-500 font-normal ml-1">/ month</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">Amount credited to your registered bank account</p>
            </div>
            <div className="flex-shrink-0">
              <div className="w-28 h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={earningsData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 9 }} />
                    <Tooltip
                      formatter={(v) => [`₹${Number(v).toLocaleString('en-IN')}`, '']}
                      contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 11 }}
                      labelStyle={{ color: '#94a3b8' }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {earningsData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950/60 border-t border-slate-800 text-xs text-slate-600 flex items-center justify-between">
          <span>College HRMS — Confidential Salary Document</span>
          <span>Generated: {new Date().toLocaleDateString('en-IN')}</span>
        </div>
      </div>

      {/* Breakdown Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Gross', value: fmt(grossSalary), color: 'text-slate-200', bg: 'bg-slate-900/60' },
          { label: 'EPF', value: fmt(deductions.epfDeduction), color: 'text-rose-400', bg: 'bg-rose-500/5' },
          { label: 'Prof. Tax', value: fmt(deductions.professionalTax), color: 'text-orange-400', bg: 'bg-orange-500/5' },
          { label: 'Net Pay', value: fmt(netTakeHome), color: 'text-emerald-400', bg: 'bg-emerald-500/5' },
        ].map(card => (
          <div key={card.label} className={`glass-panel rounded-xl border border-slate-900 p-3 ${card.bg}`}>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{card.label}</p>
            <p className={`text-sm font-extrabold mt-1 ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <p className="text-center text-xs text-slate-600 pt-1">
        For salary queries, contact HR at hr@college.edu
      </p>
    </div>
  );
};

const SlipRow = ({ label, value, highlight = false, negative = false }) => (
  <div className="flex justify-between text-sm">
    <span className="text-slate-400">{label}</span>
    <span className={`font-semibold ${negative ? 'text-rose-400' : highlight ? 'text-brand-300' : 'text-slate-200'}`}>
      {negative ? '−' : ''}{value}
    </span>
  </div>
);

// ─────────────────────────────────────────────
//  MAIN PAYROLL PAGE
// ─────────────────────────────────────────────
const Payroll = () => {
  const { token, user } = useContext(AuthContext);
  const isEmployee = user?.role === 'employee';

  const [employees, setEmployees] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loadingEmployees, setLoadingEmployees] = useState(true);

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await fetch('/api/employees', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setEmployees(data);
        }
      } catch (err) {
        console.error('Failed to fetch employees', err);
      } finally {
        setLoadingEmployees(false);
      }
    };
    fetchEmployees();
  }, [token]);

  const downloadPayslip = async (employeeId, name, month, year) => {
    try {
      const response = await fetch(`/api/payroll/payslip/${employeeId}?month=${month}&year=${year}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        alert(errorData.error || 'Failed to download payslip');
        return;
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payslip_${name.replace(/\\s+/g, '_')}_${month}_${year}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download error:', err);
      alert('An error occurred while downloading the payslip.');
    }
  };

  const EmployeeListSection = () => (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-900 pb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-200">Payslip Generation</h3>
          <p className="text-xs text-slate-400">Select month and year to generate PDF payslips.</p>
        </div>
        <div className="flex items-center gap-3">
          <select 
            value={selectedMonth} 
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="form-input text-sm py-1.5 w-32"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString('default', { month: 'long' })}</option>
            ))}
          </select>
          <select 
            value={selectedYear} 
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="form-input text-sm py-1.5 w-24"
          >
            {[selectedYear - 1, selectedYear, selectedYear + 1].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="glass-panel rounded-xl border border-slate-800 overflow-hidden">
        {loadingEmployees ? (
          <div className="p-8 flex justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Employee ID</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Designation</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {employees.map(emp => {
                  const empName = `${emp.first_name} ${emp.last_name}`;
                  const showButton = !isEmployee || String(user?.employeeId) === String(emp.id);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3 text-slate-300 font-mono text-xs">{emp.employee_code}</td>
                      <td className="px-4 py-3 text-slate-200 font-medium">{empName}</td>
                      <td className="px-4 py-3 text-slate-400">{emp.designation}</td>
                      <td className="px-4 py-3 text-right">
                        {showButton && (
                          <button 
                            onClick={() => downloadPayslip(emp.id, empName, selectedMonth, selectedYear)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 rounded border border-brand-500/20 transition-colors text-xs font-semibold"
                          >
                            <Download className="h-3.5 w-3.5" /> Payslip
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {employees.length === 0 && (
                  <tr>
                    <td colSpan="4" className="px-4 py-8 text-center text-slate-500 text-sm">No employees found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // ── Employee: show salary slip
  if (isEmployee) {
    return (
      <div className="space-y-8 max-w-7xl mx-auto">
        <div className="border-b border-slate-900 pb-5">
          <h2 className="text-2xl font-bold tracking-tight text-white">My Payroll</h2>
          <p className="text-sm text-slate-400 mt-1">Your current month salary structure and take-home breakdown.</p>
        </div>
        <SalarySlip token={token} user={user} />
        
        {/* New Payslip Download Section for Employee */}
        <EmployeeListSection />
      </div>
    );
  }

  // ── Admin: full calculator
  const [grossSalary, setGrossSalary] = useState('75000');
  const [yearsOfService, setYearsOfService] = useState('6');
  const [state, setState] = useState('General');
  const [basicPct, setBasicPct] = useState(50);
  const [hraPct, setHraPct] = useState(20);
  const [calculation, setCalculation] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const calculatePayroll = async () => {
    setError('');
    setLoading(true);

    const payload = {
      grossSalary: parseFloat(grossSalary) || 0,
      yearsOfService: parseInt(yearsOfService) || 0,
      state,
      basicPct,
      hraPct
    };

    try {
      const response = await fetch('/api/payroll/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        const data = await response.json();
        setCalculation(data);
      } else {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error');
      }
    } catch (err) {
      // Client-side formula fallback
      const gross = parseFloat(grossSalary) || 0;
      const years = parseInt(yearsOfService) || 0;
      const basic = gross * (basicPct / 100);
      const hra = gross * (hraPct / 100);
      const special = Math.max(0, gross - (basic + hra));
      const pf = Math.round(basic * 0.12);
      let esi = 0;
      if (gross <= 21000) esi = Math.round(gross * 0.0075);
      let pt = 0;
      if (state === 'Maharashtra') {
        if (gross > 7500 && gross <= 10000) pt = 175;
        else if (gross > 10000) pt = 200;
      } else if (state === 'Karnataka') { if (gross > 25000) pt = 200; }
      else if (state === 'Tamil Nadu') { if (gross > 12000) pt = 200; }
      else { if (gross > 15000) pt = 200; }
      const totalDeductions = pf + esi + pt;
      const netTakeHome = Math.max(0, gross - totalDeductions);
      const isEligible = years >= 5;
      const gratuity = isEligible ? Math.round((15 * basic * years) / 26) : 0;
      const monthlyGratuity = Math.round((15 * basic / 26) / 12);
      const employerPf = Math.round(basic * 0.12);
      const employerEsi = gross <= 21000 ? Math.round(gross * 0.0325) : 0;
      const ctc = Math.round(gross + employerPf + employerEsi + monthlyGratuity);
      setCalculation({
        earnings: { basicSalary: basic, hra, specialAllowance: special, totalGross: gross },
        deductions: { providentFund: pf, employeeStateInsurance: esi, professionalTax: pt, totalDeductions },
        takeHome: { netSalary: netTakeHome },
        gratuity: { eligible: isEligible, yearsOfService: years, totalGratuityPayable: gratuity, monthlyProvision: monthlyGratuity },
        employerContribution: { employerPf, employerEsi, monthlyGratuityProvision: monthlyGratuity, ctc }
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    calculatePayroll();
  }, [grossSalary, yearsOfService, state, basicPct, hraPct]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="border-b border-slate-900 pb-5">
        <h2 className="text-2xl font-bold tracking-tight text-white">Indian Statutory Payroll Calculator</h2>
        <p className="text-sm text-slate-400 mt-1">Configure compensation profiles and analyze EPF, ESI, Professional Tax, and Gratuity metrics.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Parameters */}
        <div className="glass-panel rounded-xl p-6 border border-slate-900 lg:col-span-4 h-fit space-y-5">
          <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
            <Calculator className="h-4 w-4 text-brand-400" /> Compensation Parameters
          </h3>

          <div className="space-y-4">
            <div>
              <label className="form-label">Monthly Gross Salary (INR) *</label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <IndianRupee className="h-4 w-4 text-slate-500" />
                </div>
                <input type="number" value={grossSalary} onChange={(e) => setGrossSalary(e.target.value)}
                  className="form-input pl-10" placeholder="e.g. 75000" />
              </div>
            </div>

            <div>
              <label className="form-label">Years of Completed Service</label>
              <input type="number" value={yearsOfService} onChange={(e) => setYearsOfService(e.target.value)}
                className="form-input" placeholder="e.g. 6" />
            </div>

            <div>
              <label className="form-label">Slab Professional Tax State</label>
              <select value={state} onChange={(e) => setState(e.target.value)} className="form-input">
                <option value="General">General Slab (₹200 &gt; 15k)</option>
                <option value="Maharashtra">Maharashtra (Slabs up to ₹200)</option>
                <option value="Karnataka">Karnataka (₹200 &gt; 25k)</option>
                <option value="Tamil Nadu">Tamil Nadu (₹200 &gt; 12k)</option>
              </select>
            </div>

            <div className="pt-2 space-y-4 border-t border-slate-800">
              <div>
                <div className="flex justify-between text-xs mb-1.5 font-medium">
                  <span className="text-slate-400">Basic Salary portion</span>
                  <span className="text-brand-400 font-semibold">{basicPct}% of Gross</span>
                </div>
                <input type="range" min="30" max="60" value={basicPct} onChange={(e) => setBasicPct(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-brand-500" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5 font-medium">
                  <span className="text-slate-400">House Rent Allowance (HRA)</span>
                  <span className="text-brand-400 font-semibold">{hraPct}% of Gross</span>
                </div>
                <input type="range" min="10" max="40" value={hraPct} onChange={(e) => setHraPct(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-brand-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Results */}
        <div className="lg:col-span-8 space-y-6">
          {loading || !calculation ? (
            <div className="glass-panel rounded-xl h-[450px] flex items-center justify-center border border-slate-900">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Earnings */}
              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-2">Monthly Earnings Break-Up</h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-slate-400">Basic Salary</span><span className="font-semibold text-slate-100">₹{calculation.earnings.basicSalary.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">HRA</span><span className="font-semibold text-slate-100">₹{calculation.earnings.hra.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Special Campus Allowance</span><span className="font-semibold text-slate-100">₹{calculation.earnings.specialAllowance.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 font-bold text-slate-200">
                    <span>Gross Compensation</span><span>₹{calculation.earnings.totalGross.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-2">Monthly Statutory Deductions</h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between"><span className="text-slate-400">Provident Fund (EPF – 12%)</span><span className="font-semibold text-red-400">₹{calculation.deductions.providentFund.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Employee State Insurance (ESI)</span>
                    <span className="font-semibold text-red-400">{calculation.deductions.employeeStateInsurance > 0 ? `₹${calculation.deductions.employeeStateInsurance.toLocaleString('en-IN')}` : '₹0 (Gross > 21k)'}</span>
                  </div>
                  <div className="flex justify-between"><span className="text-slate-400">Professional Tax (PT)</span><span className="font-semibold text-red-400">₹{calculation.deductions.professionalTax.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 font-bold text-slate-200">
                    <span>Total Deductions</span><span className="text-rose-400">₹{calculation.deductions.totalDeductions.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Net Take-Home */}
              <div className="glass-panel rounded-xl p-6 border border-slate-900 md:col-span-2 bg-gradient-to-r from-slate-900/60 to-brand-950/20 flex flex-col md:flex-row justify-between items-center gap-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-brand-400" /> Net Take-Home Salary
                  </h4>
                  <p className="text-3xl font-black text-white mt-1.5">
                    ₹{calculation.takeHome.netSalary.toLocaleString('en-IN')}
                    <span className="text-xs text-slate-500 font-medium lowercase"> / month</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm">Net cash take-home credited to the staff member's bank account.</p>
                </div>
                <div className="w-full md:w-fit shrink-0 text-center border-t md:border-t-0 md:border-l border-slate-800 pt-4 md:pt-0 md:pl-6 text-xs space-y-1.5 text-slate-400">
                  <div className="flex justify-between md:gap-8"><span>Monthly Gross:</span><span className="font-semibold text-slate-200">₹{calculation.earnings.totalGross.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between md:gap-8"><span>Tax & PF Cut:</span><span className="font-semibold text-rose-400">₹{calculation.deductions.totalDeductions.toLocaleString('en-IN')}</span></div>
                </div>
              </div>

              {/* Gratuity */}
              <div className={`glass-panel rounded-xl p-5 border border-slate-900 space-y-4 ${calculation.gratuity.eligible ? 'border-brand-500/20 bg-brand-500/[0.02]' : 'opacity-85'}`}>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-2">Gratuity Projections</h4>
                {calculation.gratuity.eligible ? (
                  <div className="space-y-2">
                    <p className="text-2xl font-extrabold text-brand-400">₹{calculation.gratuity.totalGratuityPayable.toLocaleString('en-IN')}</p>
                    <p className="text-xs text-slate-300">Eligible after <span className="font-semibold">{calculation.gratuity.yearsOfService} years</span>.</p>
                    <p className="text-[10px] text-slate-500">Formula: 15 × Last basic × service years / 26</p>
                  </div>
                ) : (
                  <div className="space-y-2 text-slate-500">
                    <div className="flex items-center gap-2 text-xs text-amber-500 font-medium">
                      <ShieldAlert className="h-4 w-4" /> Ineligible (&lt; 5 years)
                    </div>
                    <p className="text-xs text-slate-400">Statutory gratuity is payable after completing 5 years. Current profile registers {calculation.gratuity.yearsOfService} years.</p>
                  </div>
                )}
              </div>

              {/* CTC */}
              <div className="glass-panel rounded-xl p-5 border border-slate-900 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800 pb-2">Monthly Cost to Company (CTC)</h4>
                <div className="space-y-2.5 text-xs text-slate-400">
                  <div className="flex justify-between"><span>Base Gross Salary:</span><span className="font-semibold text-slate-200">₹{calculation.earnings.totalGross.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span>Employer PF Share (12%):</span><span className="font-semibold text-slate-200">₹{calculation.employerContribution.employerPf.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span>Employer ESI Share (3.25%):</span><span className="font-semibold text-slate-200">₹{calculation.employerContribution.employerEsi.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between"><span>Monthly Gratuity Provision:</span><span className="font-semibold text-slate-200">₹{calculation.employerContribution.monthlyGratuityProvision.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-indigo-400">
                    <span>Total Monthly CTC:</span><span>₹{calculation.employerContribution.ctc.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Admin Employee Payslip Section */}
      <EmployeeListSection />
    </div>
  );
};

export default Payroll;
