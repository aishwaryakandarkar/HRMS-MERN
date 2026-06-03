import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import { 
  Clock, 
  MapPin, 
  UserCheck, 
  History, 
  Calendar, 
  Clock3,
  CheckCircle2,
  TrendingUp,
  User,
  Download
} from 'lucide-react';

const Attendance = () => {
  const { token, user } = useContext(AuthContext);
  const [attendance, setAttendance] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchDate, setSearchDate] = useState(new Date().toISOString().split('T')[0]);
  const [clockedState, setClockedState] = useState({ clockedIn: false, clockedOut: false, record: null });
  const [systemTime, setSystemTime] = useState(new Date().toLocaleTimeString());
  const [errorState, setErrorState] = useState('');

  const isEmployee = user?.role === 'employee';

  // Live clock ticker
  useEffect(() => {
    const timer = setInterval(() => setSystemTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const defaultMockEmployees = [
    { id: 1, first_name: 'John', last_name: 'Doe', employee_code: 'EMP001', department: 'Computer Science', email: 'john.doe@college.edu' },
    { id: 2, first_name: 'Jane', last_name: 'Smith', employee_code: 'EMP002', department: 'Electronics', email: 'jane.smith@college.edu' },
    { id: 3, first_name: 'Robert', last_name: 'Johnson', employee_code: 'EMP003', department: 'Mechanical', email: 'robert.johnson@college.edu' }
  ];

  const defaultMockAttendance = [
    {
      id: 1, employee_id: 1, first_name: 'John', last_name: 'Doe',
      employee_code: 'EMP001', department: 'Computer Science',
      date: new Date().toISOString().split('T')[0], clock_in: '09:00:00', clock_out: '17:00:00', status: 'Present'
    },
    {
      id: 2, employee_id: 2, first_name: 'Jane', last_name: 'Smith',
      employee_code: 'EMP002', department: 'Electronics',
      date: new Date().toISOString().split('T')[0], clock_in: '09:42:15', clock_out: null, status: 'Late'
    }
  ];

  const checkCurrentUserState = async (attList, empList) => {
    // Use JWT employeeId first, then fall back to email matching
    const myEmpId = user?.employeeId;
    const employeeProfile = myEmpId
      ? empList.find(e => e.id === myEmpId)
      : empList.find(e => e.email === user?.email);

    if (!employeeProfile) return;

    try {
      const response = await fetch(`/api/attendance/today/${employeeProfile.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const statusData = await response.json();
        setClockedState({
          clockedIn: statusData.clockedIn,
          clockedOut: statusData.clockedOut,
          record: statusData.record
        });
      } else {
        throw new Error('API failed');
      }
    } catch (err) {
      const todayStr = new Date().toISOString().split('T')[0];
      const todaysRecord = attList.find(
        a => a.employee_id === employeeProfile.id && a.date && a.date.includes(todayStr)
      );

      if (todaysRecord) {
        setClockedState({ clockedIn: !todaysRecord.clock_out, clockedOut: !!todaysRecord.clock_out, record: todaysRecord });
      } else {
        setClockedState({ clockedIn: false, clockedOut: false, record: null });
      }
    }
  };

  const loadData = async () => {
    try {
      // Fetch employees — server returns only own for employee role
      const empRes = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      let loadedEmployees = [];
      if (empRes.ok) {
        loadedEmployees = await empRes.json();
        setEmployees(loadedEmployees);
      }

      // Fetch attendance — server enforces role-based filtering
      const attRes = await fetch(`/api/attendance?date=${searchDate}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (attRes.ok) {
        const attData = await attRes.json();
        setAttendance(attData);
        checkCurrentUserState(attData, loadedEmployees);
      } else {
        throw new Error('API failed');
      }
    } catch (err) {
      console.warn('Attendance GET failed. Loading client-side mock logs...');
      const savedEmployees = localStorage.getItem('hrms_employees_mock')
        ? JSON.parse(localStorage.getItem('hrms_employees_mock'))
        : defaultMockEmployees;
      setEmployees(savedEmployees);

      const savedAttendance = localStorage.getItem('hrms_attendance_mock')
        ? JSON.parse(localStorage.getItem('hrms_attendance_mock'))
        : defaultMockAttendance;

      // For employees, only show their own records as fallback
      const myEmpId = user?.employeeId;
      const emp = myEmpId
        ? savedEmployees.find(e => e.id === myEmpId)
        : savedEmployees.find(e => e.email === user?.email);

      const filtered = isEmployee && emp
        ? savedAttendance.filter(a => a.employee_id === emp.id)
        : savedAttendance;

      setAttendance(filtered);
      checkCurrentUserState(savedAttendance, savedEmployees);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, searchDate]);

  const handleExport = async () => {
    const [year, month] = searchDate.split('-');
    const url = `/api/attendance/export?month=${month}&year=${year}`;
    
    try {
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        alert('Failed to export data');
        return;
      }
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `Attendance_${month}_${year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error('Export error:', err);
      alert('Error exporting file.');
    }
  };

  const handleClockAction = async () => {
    setErrorState('');

    const myEmpId = user?.employeeId;
    const empProfile = myEmpId
      ? employees.find(e => e.id === myEmpId)
      : employees.find(e => e.email === user?.email);
    const targetEmpId = empProfile ? empProfile.id : (isEmployee ? null : 1);

    if (!targetEmpId) {
      setErrorState('No employee profile is linked to your account. Contact HR.');
      return;
    }

    if (clockedState.clockedOut) {
      alert("You have already completed your attendance for today!");
      return;
    }

    const isClockOut = clockedState.clockedIn;
    const endpoint = isClockOut ? '/api/attendance/clockout' : '/api/attendance/clockin';
    const body = {
      employee_id: targetEmpId
    };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      const data = await response.json();
      if (response.ok) {
        loadData();
      } else {
        if (data.error) {
          alert(data.error);
          setErrorState(data.error);
        } else {
          throw new Error('API update failed');
        }
      }
    } catch (err) {
      // Offline fallback
      const todayStr = new Date().toISOString().split('T')[0];
      const timeStr = new Date().toTimeString().split(' ')[0];
      let updatedAttendance = [...attendance];

      const targetEmp = employees.find(e => e.id === targetEmpId) || {
        first_name: 'Faculty', last_name: 'Member', employee_code: 'EMP001', department: 'Administration'
      };

      if (isClockOut) {
        updatedAttendance = attendance.map(a =>
          a.employee_id === targetEmpId && a.date && a.date.includes(todayStr)
            ? { ...a, clock_out: timeStr } : a
        );
      } else {
        const exists = attendance.some(a => a.employee_id === targetEmpId && a.date && a.date.includes(todayStr));
        if (exists) {
          alert("You have already clocked in today!");
          return;
        }

        const newRecord = {
          id: Date.now(), employee_id: targetEmpId,
          first_name: targetEmp.first_name, last_name: targetEmp.last_name,
          employee_code: targetEmp.employee_code, department: targetEmp.department,
          date: todayStr, clock_in: timeStr, clock_out: null,
          status: timeStr > '09:30:00' ? 'Late' : 'Present'
        };
        updatedAttendance.push(newRecord);
      }

      setAttendance(updatedAttendance);
      localStorage.setItem('hrms_attendance_mock', JSON.stringify(updatedAttendance));
      
      if (isClockOut) {
        const matchingRecord = updatedAttendance.find(a => a.employee_id === targetEmpId && a.date && a.date.includes(todayStr));
        setClockedState({ clockedIn: false, clockedOut: true, record: matchingRecord });
      } else {
        const matchingRecord = updatedAttendance.find(a => a.employee_id === targetEmpId && a.date && a.date.includes(todayStr));
        setClockedState({ clockedIn: true, clockedOut: false, record: matchingRecord });
      }
    }
  };

  // Personal stats for employee role
  const myPresentDays = isEmployee ? attendance.filter(a => a.status === 'Present').length : 0;
  const myLateDays = isEmployee ? attendance.filter(a => a.status === 'Late').length : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="border-b border-slate-900 pb-5">
        <h2 className="text-2xl font-bold tracking-tight text-white">Attendance Tracking</h2>
        <p className="text-sm text-slate-400 mt-1">
          {isEmployee
            ? 'Clock in/out and review your personal attendance history.'
            : 'Simulate employee terminal check-ins and review historical clock records.'}
        </p>
      </div>

      {/* Grid: Clock Panel + Stats */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Clock Panel — shown to everyone */}
        <div className="glass-panel rounded-xl p-6 border border-slate-900 flex flex-col items-center justify-between text-center relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-brand-500 to-indigo-500" />

          <div className="mt-4">
            <div className="p-3 bg-brand-500/10 rounded-full inline-flex text-brand-400 mb-3 animate-pulse">
              <MapPin className="h-6 w-6" />
            </div>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Campus Geo-Location</p>
            <p className="text-sm text-slate-300 font-medium mt-0.5">Academic Block – II</p>
          </div>

          <div className="my-8">
            <p className="text-4xl font-extrabold text-white tracking-tight font-mono">{systemTime}</p>
            <p className="text-xs text-slate-500 mt-2 font-medium">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>

          {clockedState.clockedOut ? (
            <div className="w-full py-3.5 px-6 rounded-xl font-bold text-sm bg-slate-900 border border-slate-800 text-slate-400 flex justify-center items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Attendance Complete for Today
            </div>
          ) : (
            <button
              onClick={handleClockAction}
              className={`w-full py-3.5 px-6 rounded-xl font-bold text-sm shadow-xl transition-all duration-300 flex justify-center items-center gap-2 active:scale-[0.98] ${
                clockedState.clockedIn
                  ? 'bg-gradient-to-r from-rose-600 to-red-500 hover:brightness-110 text-white shadow-red-500/10'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white shadow-emerald-500/10'
              }`}
            >
              <Clock className="h-4 w-4" />
              {clockedState.clockedIn ? 'Clock Out' : 'Clock In'}
            </button>
          )}

          {errorState && (
            <p className="mt-3 text-xs text-rose-400 font-medium">{errorState}</p>
          )}

          {clockedState.record && (
            <div className="mt-5 text-left w-full border-t border-slate-800 pt-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Check In Time:</span>
                <span className="font-semibold text-slate-300">{clockedState.record.clock_in}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Check Out Time:</span>
                <span className="font-semibold text-slate-300">{clockedState.record.clock_out || '--:--:--'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status:</span>
                <span className={`font-bold uppercase ${
                  clockedState.record.status === 'Present' ? 'text-emerald-400' : 'text-amber-400'
                }`}>{clockedState.record.status}</span>
              </div>
            </div>
          )}
        </div>

        {/* Stats panel */}
        <div className="md:col-span-2 space-y-6 flex flex-col justify-between">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
            {isEmployee ? (
              // Employee: personal stats
              <>
                <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">My Present Days</span>
                    <span className="text-3xl font-extrabold text-emerald-400 mt-2 block">{myPresentDays}</span>
                    <span className="text-xs text-slate-400 mt-1 block">On-time arrivals in filtered range</span>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> Present days counted
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">My Late Arrivals</span>
                    <span className="text-3xl font-extrabold text-amber-400 mt-2 block">{myLateDays}</span>
                    <span className="text-xs text-slate-400 mt-1 block">Past 9:30 AM grace period</span>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                    <Clock3 className="h-4 w-4" /> Threshold audit active
                  </div>
                </div>
              </>
            ) : (
              // Admin: campus-wide stats
              <>
                <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Today's Roster Status</span>
                    <span className="text-3xl font-extrabold text-white mt-2 block">
                      {attendance.filter(a => a.status === 'Present' || a.status === 'Late').length} / {employees.length}
                    </span>
                    <span className="text-xs text-slate-400 mt-1 block">Staff members present today</span>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                    <UserCheck className="h-4 w-4" /> Present Status Logs Active
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Late Arrival Rate</span>
                    <span className="text-3xl font-extrabold text-amber-400 mt-2 block">
                      {Math.round((attendance.filter(a => a.status === 'Late').length / Math.max(1, attendance.length)) * 100)}%
                    </span>
                    <span className="text-xs text-slate-400 mt-1 block">Arrived past grace period (9:30 AM)</span>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                    <Clock3 className="h-4 w-4" /> Threshold Audit active
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Date filter */}
          <div className="glass-panel rounded-xl p-4 border border-slate-900 flex items-center gap-4 bg-slate-950/20">
            <Calendar className="h-5 w-5 text-slate-400" />
            <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                  {isEmployee ? 'Browse My Attendance by Date' : 'Review Specific Date Logs'}
                </label>
                <input
                  type="date"
                  value={searchDate}
                  onChange={(e) => setSearchDate(e.target.value)}
                  className="bg-transparent border-none text-slate-200 focus:outline-none text-sm font-semibold mt-0.5 cursor-pointer"
                />
              </div>
              {!isEmployee && (
                <button 
                  onClick={handleExport}
                  className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 rounded border border-brand-500/20 transition-colors text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> Export Excel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Log Table */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex items-center gap-2">
          <History className="h-5 w-5 text-brand-400" />
          <h3 className="text-base font-semibold text-slate-200">
            {isEmployee ? `My Attendance Log — ${searchDate}` : `Daily Attendance Logs (${searchDate})`}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                <th className="px-6 py-4">Faculty ID</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Department</th>
                <th className="px-6 py-4">Clock In</th>
                <th className="px-6 py-4">Clock Out</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-500">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent mx-auto" />
                  </td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-sm text-slate-500">
                    {isEmployee ? 'No attendance record found for this date.' : 'No check-in logs recorded for this date.'}
                  </td>
                </tr>
              ) : (
                attendance.map((att) => (
                  <tr key={att.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                    <td className="px-6 py-4 font-mono font-medium text-brand-400">{att.employee_code}</td>
                    <td className="px-6 py-4 font-semibold text-slate-100">{att.first_name} {att.last_name}</td>
                    <td className="px-6 py-4 text-slate-400">{att.department}</td>
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-300">{att.clock_in}</td>
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-300">
                      {att.clock_out || <span className="text-slate-600">--:--:--</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        att.status === 'Present'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : att.status === 'Late'
                          ? 'bg-amber-500/10 text-amber-400'
                          : 'bg-rose-500/10 text-rose-400'
                      }`}>
                        {att.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Attendance;
