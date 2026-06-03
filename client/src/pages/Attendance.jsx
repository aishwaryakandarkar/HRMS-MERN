import React, { useState, useEffect, useContext, useCallback } from 'react';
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
  Download,
  LogIn,
  LogOut,
  Loader2,
  Users,
  AlertCircle,
  List,
  LayoutGrid,
} from 'lucide-react';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const today = () => new Date().toISOString().split('T')[0];

const fmtTime = (t) => {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

const calcHoursWorked = (clockIn, clockOut) => {
  if (!clockIn || !clockOut) return '—';
  const toMins = (t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const diff = toMins(clockOut) - toMins(clockIn);
  if (diff <= 0) return '—';
  return `${Math.floor(diff / 60)}h ${diff % 60}m`;
};

const fmtDate = (d) => {
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Status badge component
const StatusBadge = ({ status }) => {
  const cls =
    status === 'Present'
      ? 'bg-emerald-500/10 text-emerald-400'
      : status === 'Late'
      ? 'bg-amber-500/10 text-amber-400'
      : 'bg-rose-500/10 text-rose-400';
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${cls}`}>
      {status}
    </span>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// EMPLOYEE VIEW
// ═════════════════════════════════════════════════════════════════════════════
const EmployeeView = ({ token, user }) => {
  const [todayRecord, setTodayRecord] = useState(undefined); // undefined = loading
  const [clockLoading, setClockLoading] = useState(false);
  const [clockError, setClockError] = useState('');
  const [systemTime, setSystemTime] = useState(new Date().toLocaleTimeString());

  const now = new Date();
  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear, setSelYear] = useState(now.getFullYear());
  const [myLogs, setMyLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setSystemTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);

  // Fetch today record
  const fetchToday = useCallback(async () => {
    try {
      const res = await fetch('/api/attendance/today', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Trust the server — it already filters WHERE date = CURRENT_DATE
        // No client-side date comparison needed (avoids IST/UTC timezone bugs)
        setTodayRecord(data); // null or the record object
      } else {
        setTodayRecord(null);
      }
    } catch {
      setTodayRecord(null);
    }
  }, [token]);

  // Fetch monthly log
  const fetchMyLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch(
        `/api/attendance/my?month=${selMonth}&year=${selYear}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        setMyLogs(await res.json());
      } else {
        setMyLogs([]);
      }
    } catch {
      setMyLogs([]);
    } finally {
      setLogsLoading(false);
    }
  }, [token, selMonth, selYear]);

  // Mount: fetch today + set midnight reset timeout
  useEffect(() => {
    fetchToday();

    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const msToMidnight = midnight - new Date();
    const tid = setTimeout(() => fetchToday(), msToMidnight);
    return () => clearTimeout(tid);
  }, [fetchToday]);

  useEffect(() => {
    fetchMyLogs();
  }, [fetchMyLogs]);

  // Derive states
  const notClockedIn = todayRecord === null;
  const clockedIn = todayRecord !== null && todayRecord !== undefined && todayRecord.clock_out === null;
  const completed = todayRecord !== null && todayRecord !== undefined && todayRecord.clock_out !== null;

  // Clock action handler
  const handleClock = async (action) => {
    setClockError('');
    setClockLoading(true);
    try {
      const res = await fetch(`/api/attendance/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        await fetchToday();
        await fetchMyLogs();
      } else {
        setClockError(data.error || 'Action failed.');
      }
    } catch {
      setClockError('Network error. Please try again.');
    } finally {
      setClockLoading(false);
    }
  };

  // Build full monthly table (fill absent for Mon–Sat with no record)
  const buildMonthlyRows = () => {
    const year = selYear;
    const month = selMonth;
    const daysInMonth = new Date(year, month, 0).getDate();
    const rows = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const dayOfWeek = dt.getDay(); // 0=Sun
      if (dayOfWeek === 0) continue; // skip Sundays

      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dbRow = myLogs.find((r) => {
        // Timezone-safe: pg DATE columns can arrive as "YYYY-MM-DD" strings
        // or as full ISO timestamps. Parse using local date parts to avoid
        // IST/UTC offset shifting the date by one day.
        const raw = r.date ? r.date.toString() : '';
        let rd;
        if (raw.length === 10) {
          // Plain "YYYY-MM-DD" string — use directly
          rd = raw;
        } else {
          // Full timestamp — parse into local calendar date
          const dt2 = new Date(raw);
          rd = `${dt2.getFullYear()}-${String(dt2.getMonth() + 1).padStart(2, '0')}-${String(dt2.getDate()).padStart(2, '0')}`;
        }
        return rd === dateStr;
      });

      if (dbRow) {
        const isLate = dbRow.clock_in && dbRow.clock_in > '09:30:00';
        rows.push({
          dateStr,
          clock_in: dbRow.clock_in,
          clock_out: dbRow.clock_out,
          status: isLate ? 'Late' : 'Present',
        });
      } else {
        // Only mark past/today dates as absent; future dates show nothing
        const today_ = new Date();
        today_.setHours(0, 0, 0, 0);
        if (dt <= today_) {
          rows.push({ dateStr, clock_in: null, clock_out: null, status: 'Absent' });
        }
      }
    }

    return rows;
  };

  const monthRows = buildMonthlyRows();
  const presentCount = monthRows.filter((r) => r.status === 'Present').length;
  const absentCount = monthRows.filter((r) => r.status === 'Absent').length;
  const lateCount = monthRows.filter((r) => r.status === 'Late').length;

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const YEARS = [2024, 2025, 2026];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="border-b border-slate-900 pb-5">
        <h2 className="text-2xl font-bold tracking-tight text-white">Attendance</h2>
        <p className="text-sm text-slate-400 mt-1">Track your daily attendance</p>
      </div>

      {/* Clock Panel */}
      <div className="glass-panel rounded-xl border border-slate-900 overflow-hidden shadow-2xl">
        <div className="h-1.5 bg-gradient-to-r from-brand-500 via-indigo-500 to-purple-500" />

        <div className="p-6 flex flex-col md:flex-row gap-8 items-center md:items-stretch">
          {/* Left: Location + Time */}
          <div className="flex flex-col items-center justify-center gap-4 min-w-[180px]">
            <div className="p-3 bg-brand-500/10 rounded-full inline-flex text-brand-400 animate-pulse">
              <MapPin className="h-6 w-6" />
            </div>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Campus Geo-Location</p>
            <p className="text-sm text-slate-300 font-medium">Academic Block – II</p>
            <p className="text-4xl font-extrabold text-white tracking-tight font-mono">{systemTime}</p>
            <p className="text-xs text-slate-500 font-medium text-center">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>

          {/* Divider */}
          <div className="hidden md:block w-px bg-slate-800 self-stretch" />

          {/* Right: Status + Buttons */}
          <div className="flex-1 flex flex-col items-center justify-center gap-5">
            {/* Status pill */}
            <div>
              {todayRecord === undefined && (
                <span className="px-4 py-1.5 rounded-full text-xs font-bold bg-slate-800 text-slate-400 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" /> Loading...
                </span>
              )}
              {notClockedIn && todayRecord !== undefined && (
                <span className="px-4 py-2 rounded-full text-sm font-bold bg-slate-800 text-slate-400">
                  Not clocked in yet
                </span>
              )}
              {clockedIn && (
                <span className="px-4 py-2 rounded-full text-sm font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  ● Clocked in at {fmtTime(todayRecord.clock_in)}
                </span>
              )}
              {completed && (
                <span className="px-4 py-2 rounded-full text-sm font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  ✓ Completed — {calcHoursWorked(todayRecord.clock_in, todayRecord.clock_out)} worked
                </span>
              )}
            </div>

            {/* Error */}
            {clockError && (
              <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {clockError}
              </div>
            )}

            {/* Buttons */}
            <div className="grid grid-cols-2 gap-4 w-full max-w-sm">
              {/* Clock In */}
              <button
                onClick={() => handleClock('clockin')}
                disabled={!notClockedIn || clockLoading}
                className={`flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm shadow-xl transition-all ${
                  notClockedIn && !clockLoading
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white shadow-emerald-500/10 active:scale-[0.97]'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'
                }`}
              >
                {clockLoading && notClockedIn ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                Clock In
              </button>

              {/* Clock Out */}
              <button
                onClick={() => handleClock('clockout')}
                disabled={!clockedIn || clockLoading}
                className={`flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm shadow-xl transition-all ${
                  clockedIn && !clockLoading
                    ? 'bg-gradient-to-r from-rose-600 to-red-500 hover:brightness-110 text-white shadow-red-500/10 active:scale-[0.97]'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'
                }`}
              >
                {clockLoading && clockedIn ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                Clock Out
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Log Section */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-brand-400" />
            <h3 className="text-base font-semibold text-slate-200">My Attendance Log</h3>
          </div>
          {/* Month + Year selector */}
          <div className="flex items-center gap-2">
            <select
              value={selMonth}
              onChange={(e) => setSelMonth(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
            <select
              value={selYear}
              onChange={(e) => setSelYear(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-brand-500"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Clock In</th>
                <th className="px-6 py-4">Clock Out</th>
                <th className="px-6 py-4">Hours Worked</th>
                <th className="px-6 py-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {logsLoading ? (
                <tr>
                  <td colSpan={5} className="text-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-400 mx-auto" />
                  </td>
                </tr>
              ) : monthRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-sm text-slate-500">
                    No working days in this period.
                  </td>
                </tr>
              ) : (
                monthRows.map((row) => (
                  <tr key={row.dateStr} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                    <td className="px-6 py-3.5 font-medium text-slate-300">{fmtDate(row.dateStr)}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-300">{fmtTime(row.clock_in)}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-300">{fmtTime(row.clock_out)}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-400">{calcHoursWorked(row.clock_in, row.clock_out)}</td>
                    <td className="px-6 py-3.5"><StatusBadge status={row.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
            {!logsLoading && monthRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-950/50 border-t border-slate-800">
                  <td colSpan={5} className="px-6 py-3 text-xs font-semibold text-slate-400">
                    <span className="text-emerald-400">Present: {presentCount}</span>
                    <span className="mx-3 text-slate-700">|</span>
                    <span className="text-rose-400">Absent: {absentCount}</span>
                    <span className="mx-3 text-slate-700">|</span>
                    <span className="text-amber-400">Late: {lateCount}</span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// ADMIN VIEW
// ═════════════════════════════════════════════════════════════════════════════
const AdminView = ({ token }) => {
  const [selectedDate, setSelectedDate] = useState(today());
  const [tableView, setTableView] = useState('logs'); // 'logs' | 'roster'
  const [logsData, setLogsData] = useState([]);
  const [rosterData, setRosterData] = useState([]);
  const [rosterStats, setRosterStats] = useState({ present: 0, total: 0 });
  const [lateRate, setLateRate] = useState({ late_pct: 0, late_count: 0, total_present: 0 });
  const [tableLoading, setTableLoading] = useState(false);
  const [systemTime, setSystemTime] = useState(new Date().toLocaleTimeString());

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setSystemTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchAll = useCallback(async (date) => {
    setTableLoading(true);
    try {
      const [logsRes, rosterRes, lateRes] = await Promise.all([
        fetch(`/api/attendance/logs?date=${date}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/attendance/roster?date=${date}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/attendance/late-rate?date=${date}`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (logsRes.ok) setLogsData(await logsRes.json());
      else setLogsData([]);

      if (rosterRes.ok) {
        const rd = await rosterRes.json();
        setRosterData(rd);
        setRosterStats({
          present: rd.filter((r) => r.status === 'Present').length,
          total: rd.length,
        });
      } else {
        setRosterData([]);
        setRosterStats({ present: 0, total: 0 });
      }

      if (lateRes.ok) setLateRate(await lateRes.json());
      else setLateRate({ late_pct: 0, late_count: 0, total_present: 0 });
    } catch (err) {
      console.error('Admin fetch error:', err);
    } finally {
      setTableLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAll(selectedDate);
  }, [fetchAll, selectedDate]);

  const handleExport = async () => {
    const [year, month] = selectedDate.split('-');
    const url = `/api/attendance/export?month=${month}&year=${year}`;
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) { alert('Export failed'); return; }
      const blob = await res.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `Attendance_${month}_${year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objectUrl);
    } catch { alert('Error exporting file.'); }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="border-b border-slate-900 pb-5">
        <h2 className="text-2xl font-bold tracking-tight text-white">Attendance</h2>
        <p className="text-sm text-slate-400 mt-1">
          Simulate employee terminal check-ins and review historical clock records.
        </p>
      </div>

      {/* Top Stats Row — 3 cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Campus Geo-Location */}
        <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col items-center justify-center text-center gap-3">
          <div className="p-3 bg-brand-500/10 rounded-full inline-flex text-brand-400 animate-pulse">
            <MapPin className="h-6 w-6" />
          </div>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Campus Geo-Location</p>
          <p className="text-sm text-slate-300 font-medium">Academic Block – II</p>
          <p className="text-2xl font-extrabold text-white font-mono">{systemTime}</p>
        </div>

        {/* Card 2: Today's Roster Status */}
        <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Today's Roster Status</span>
            <span className="text-4xl font-extrabold text-white mt-2 block">
              {rosterStats.present} <span className="text-xl text-slate-500">/ {rosterStats.total}</span>
            </span>
            <span className="text-xs text-slate-400 mt-1 block">Staff members present today</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
            <UserCheck className="h-4 w-4" /> Present Status Logs Active
          </div>
        </div>

        {/* Card 3: Late Arrival Rate */}
        <div className="glass-panel rounded-xl p-5 border border-slate-900 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Late Arrival Rate</span>
            <span className="text-4xl font-extrabold text-amber-400 mt-2 block">{lateRate.late_pct}%</span>
            <span className="text-xs text-slate-400 mt-1 block">Arrived past grace period (9:30 AM)</span>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-400 font-medium">
            <Clock3 className="h-4 w-4" /> Threshold Audit active
          </div>
        </div>
      </div>

      {/* Toggle + Date picker + Export */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
        {/* Toggle buttons */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800">
          <button
            onClick={() => setTableView('logs')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tableView === 'logs'
                ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <List className="h-4 w-4" /> Full Logs
          </button>
          <button
            onClick={() => setTableView('roster')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tableView === 'roster'
                ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" /> Today's Roster
          </button>
        </div>

        {/* Date picker + Export */}
        <div className="flex items-center gap-3">
          <div className="glass-panel rounded-xl p-2.5 border border-slate-900 flex items-center gap-2 bg-slate-950/20">
            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent border-none text-slate-200 focus:outline-none text-sm font-semibold cursor-pointer"
            />
          </div>
          <button
            onClick={handleExport}
            className="inline-flex shrink-0 items-center gap-1.5 px-3 py-2 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 rounded-xl border border-brand-500/20 transition-colors text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export Excel
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel border border-slate-900 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 flex items-center gap-2">
          <History className="h-5 w-5 text-brand-400" />
          <h3 className="text-base font-semibold text-slate-200">
            {tableView === 'logs'
              ? `Full Logs — ${selectedDate}`
              : `Roster — ${selectedDate}`}
          </h3>
        </div>

        <div className="overflow-x-auto">
          {tableView === 'logs' ? (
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
                {tableLoading ? (
                  <tr><td colSpan={6} className="text-center py-10"><Loader2 className="h-6 w-6 animate-spin text-brand-400 mx-auto" /></td></tr>
                ) : logsData.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-12 text-sm text-slate-500">No check-in logs recorded for {selectedDate}.</td></tr>
                ) : (
                  logsData.map((row) => {
                    const isLate = row.clock_in && row.clock_in > '09:30:00';
                    const derivedStatus = isLate ? 'Late' : row.status || 'Present';
                    return (
                      <tr key={row.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                        <td className="px-6 py-4 font-mono font-medium text-brand-400">{row.faculty_id}</td>
                        <td className="px-6 py-4 font-semibold text-slate-100">{row.first_name} {row.last_name}</td>
                        <td className="px-6 py-4 text-slate-400">{row.department}</td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-300">{fmtTime(row.clock_in)}</td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-300">{fmtTime(row.clock_out)}</td>
                        <td className="px-6 py-4"><StatusBadge status={derivedStatus} /></td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-900 text-xs font-semibold uppercase text-slate-400 tracking-wider">
                  <th className="px-6 py-4">Faculty ID</th>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Department</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {tableLoading ? (
                  <tr><td colSpan={4} className="text-center py-10"><Loader2 className="h-6 w-6 animate-spin text-brand-400 mx-auto" /></td></tr>
                ) : rosterData.length === 0 ? (
                  <tr><td colSpan={4} className="text-center py-12 text-sm text-slate-500">No employee data found.</td></tr>
                ) : (
                  rosterData.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-900/30 transition-colors text-sm text-slate-200">
                      <td className="px-6 py-4 font-mono font-medium text-brand-400">{row.faculty_id}</td>
                      <td className="px-6 py-4 font-semibold text-slate-100">{row.first_name} {row.last_name}</td>
                      <td className="px-6 py-4 text-slate-400">{row.department}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          row.status === 'Present'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-rose-500/10 text-rose-400'
                        }`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// ROOT COMPONENT — splits on role
// ═════════════════════════════════════════════════════════════════════════════
const Attendance = () => {
  const { token, user } = useContext(AuthContext);

  if (!user) return null;

  if (user.role === 'admin') {
    return <AdminView token={token} user={user} />;
  }

  return <EmployeeView token={token} user={user} />;
};

export default Attendance;
