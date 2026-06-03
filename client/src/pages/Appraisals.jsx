import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../App';
import { 
  FileSpreadsheet, Plus, X, Star, CheckCircle, Clock, 
  ChevronRight, AlertCircle, BarChart2 
} from 'lucide-react';

const StarRating = ({ rating, setRating, readonly = false }) => {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => !readonly && setRating(star)}
          className={`focus:outline-none transition-colors ${
            star <= rating ? 'text-amber-400' : 'text-slate-600 hover:text-amber-400/50'
          } ${(readonly && star > rating) ? 'opacity-30' : ''}`}
        >
          <Star className={`h-6 w-6 ${star <= rating ? 'fill-current' : ''}`} />
        </button>
      ))}
    </div>
  );
};

const KPISlider = ({ label, value, onChange, readonly }) => {
  return (
    <div className="flex items-center justify-between gap-4 p-3 bg-slate-900/50 rounded-lg border border-slate-800">
      <span className="text-sm font-medium text-slate-300 flex-1">{label}</span>
      <div className="flex items-center gap-3">
        <StarRating rating={value} setRating={onChange} readonly={readonly} />
      </div>
    </div>
  );
};

const Appraisals = () => {
  const { user, token } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('cycles');
  
  // Data States
  const [cycles, setCycles] = useState([]);
  const [openCycles, setOpenCycles] = useState([]);
  const [myAppraisals, setMyAppraisals] = useState([]);
  const [cycleAppraisals, setCycleAppraisals] = useState([]);
  const [selectedCycle, setSelectedCycle] = useState(null);
  
  // UI States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modal States
  const [showCreateCycle, setShowCreateCycle] = useState(false);
  const [showSelfAssess, setShowSelfAssess] = useState(false);
  const [showManagerReview, setShowManagerReview] = useState(false);
  const [selectedAppraisal, setSelectedAppraisal] = useState(null);

  // Forms
  const [cycleForm, setCycleForm] = useState({ title: '', year: new Date().getFullYear(), start_date: '', end_date: '' });
  const [assessForm, setAssessForm] = useState({ 
    self_rating: 0, 
    self_comments: '', 
    kpis: { Attendance: 0, 'Task Completion': 0, Communication: 0, Teamwork: 0, 'Technical Skills': 0 } 
  });
  const [reviewForm, setReviewForm] = useState({ 
    manager_rating: 0, 
    manager_comments: '', 
    recommended_increment_pct: 0,
    kpis: { Attendance: 0, 'Task Completion': 0, Communication: 0, Teamwork: 0, 'Technical Skills': 0 } 
  });

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  const loadData = async () => {
    setLoading(true);
    try {
      if (user.role === 'admin') {
        const res = await fetch('/api/appraisals/cycles', { headers });
        if (res.ok) setCycles(await res.json());
      } else {
        const [openRes, myRes] = await Promise.all([
          fetch('/api/appraisals/open-cycles', { headers }),
          fetch('/api/appraisals/my', { headers })
        ]);
        if (openRes.ok) setOpenCycles(await openRes.json());
        if (myRes.ok) setMyAppraisals(await myRes.json());
      }
    } catch (err) {
      setError('Failed to load data');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [user.role, token]);

  const loadCycleAppraisals = async (cycle) => {
    setSelectedCycle(cycle);
    setLoading(true);
    try {
      const res = await fetch(`/api/appraisals/cycles/${cycle.id}/appraisals`, { headers });
      if (res.ok) {
        setCycleAppraisals(await res.json());
        setActiveTab('appraisals');
      }
    } catch (err) {
      setError('Failed to load cycle appraisals');
    }
    setLoading(false);
  };

  const handleCreateCycle = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/appraisals/cycles', {
        method: 'POST',
        headers,
        body: JSON.stringify(cycleForm)
      });
      if (res.ok) {
        setShowCreateCycle(false);
        setCycleForm({ title: '', year: new Date().getFullYear(), start_date: '', end_date: '' });
        loadData();
      }
    } catch (err) {
      setError('Failed to create cycle');
    }
  };

  const handleCloseCycle = async (id) => {
    if (!window.confirm('Are you sure you want to close this cycle?')) return;
    try {
      await fetch(`/api/appraisals/cycles/${id}/close`, { method: 'PATCH', headers });
      loadData();
    } catch (err) {
      setError('Failed to close cycle');
    }
  };

  const handleSelfAssess = async (e) => {
    e.preventDefault();
    if (assessForm.self_rating === 0 || Object.values(assessForm.kpis).includes(0)) {
      return alert('Please rate all KPIs and Overall rating.');
    }
    try {
      const res = await fetch(`/api/appraisals/cycles/${selectedCycle.id}/self-assess`, {
        method: 'POST',
        headers,
        body: JSON.stringify(assessForm)
      });
      if (res.ok) {
        setShowSelfAssess(false);
        loadData();
      }
    } catch (err) {
      setError('Failed to submit self assessment');
    }
  };

  const fetchAppraisalDetails = async (appraisalId) => {
    try {
      const res = await fetch(`/api/appraisals/${appraisalId}`, { headers });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.error(err);
    }
    return null;
  };

  const openManagerReview = async (app) => {
    setSelectedAppraisal(app);
    // Fetch full details for KPIs
    const details = await fetchAppraisalDetails(app.id);
    if (details) {
      app.kpis = details.kpis;
    }
    setReviewForm({ 
      manager_rating: app.manager_rating || 0, 
      manager_comments: app.manager_comments || '', 
      recommended_increment_pct: app.recommended_increment_pct || 0,
      kpis: { Attendance: 0, 'Task Completion': 0, Communication: 0, Teamwork: 0, 'Technical Skills': 0 } 
    });
    setShowManagerReview(true);
  };

  const handleManagerReview = async (e) => {
    e.preventDefault();
    if (reviewForm.manager_rating === 0 || Object.values(reviewForm.kpis).includes(0)) {
      return alert('Please rate all KPIs and Overall rating.');
    }
    try {
      const res = await fetch(`/api/appraisals/${selectedAppraisal.id}/manager-review`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(reviewForm)
      });
      if (res.ok) {
        setShowManagerReview(false);
        loadCycleAppraisals(selectedCycle);
      }
    } catch (err) {
      setError('Failed to submit manager review');
    }
  };

  const StatusBadge = ({ status }) => {
    const maps = {
      pending_self: { bg: 'bg-amber-500/10', text: 'text-amber-400', icon: Clock, label: 'Pending Employee' },
      pending_manager: { bg: 'bg-blue-500/10', text: 'text-blue-400', icon: Clock, label: 'Pending Manager' },
      completed: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', icon: CheckCircle, label: 'Completed' },
      open: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', icon: CheckCircle, label: 'Open' },
      closed: { bg: 'bg-slate-500/10', text: 'text-slate-400', icon: X, label: 'Closed' }
    };
    const mapped = maps[status] || maps.pending_self;
    const Icon = mapped.icon;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${mapped.bg} ${mapped.text}`}>
        <Icon className="h-3.5 w-3.5" />
        {mapped.label}
      </span>
    );
  };

  if (loading && cycles.length === 0 && openCycles.length === 0 && myAppraisals.length === 0) {
    return <div className="text-center p-12 text-slate-400 animate-pulse">Loading Appraisals...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-brand-400" />
            Performance Appraisals
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {user.role === 'admin' ? 'Manage review cycles and evaluate staff performance.' : 'Complete your self assessments and view past reviews.'}
          </p>
        </div>
        {user.role === 'admin' && activeTab === 'cycles' && (
          <button
            onClick={() => setShowCreateCycle(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-brand-600 transition-all"
          >
            <Plus className="h-4 w-4" />
            New Cycle
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* ADMIN VIEW */}
      {user.role === 'admin' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          {activeTab === 'appraisals' && selectedCycle && (
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-800/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <button onClick={() => setActiveTab('cycles')} className="hover:text-white transition-colors">Cycles</button>
                <ChevronRight className="h-4 w-4" />
                <span className="text-white font-medium">{selectedCycle.title}</span>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/50 border-b border-slate-800">
                  {activeTab === 'cycles' ? (
                    <>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Title</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Year</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Period</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</th>
                    </>
                  ) : (
                    <>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Employee</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Department</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Self Rating</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Manager Rating</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {activeTab === 'cycles' && cycles.map(cycle => (
                  <tr key={cycle.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-white">{cycle.title}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">{cycle.year}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">
                      {new Date(cycle.start_date).toLocaleDateString()} - {new Date(cycle.end_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={cycle.status} /></td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button 
                        onClick={() => loadCycleAppraisals(cycle)}
                        className="text-sm font-medium text-brand-400 hover:text-brand-300 transition-colors"
                      >
                        View Appraisals
                      </button>
                      {cycle.status === 'open' && (
                        <button 
                          onClick={() => handleCloseCycle(cycle.id)}
                          className="text-sm font-medium text-slate-500 hover:text-red-400 transition-colors"
                        >
                          Close Cycle
                        </button>
                      )}
                    </td>
                  </tr>
                ))}

                {activeTab === 'appraisals' && cycleAppraisals.map(app => (
                  <tr key={app.id} className="hover:bg-slate-800/20 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-white">{app.first_name} {app.last_name}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-400">{app.department}</td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex justify-center text-amber-400 items-center gap-1">
                        <Star className="h-4 w-4 fill-current" />
                        <span className="text-sm font-medium text-white">{app.self_rating || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex justify-center text-amber-400 items-center gap-1">
                        <Star className="h-4 w-4 fill-current" />
                        <span className="text-sm font-medium text-white">{app.manager_rating || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={app.status} /></td>
                    <td className="px-6 py-4 text-right">
                      {app.status === 'pending_manager' && (
                        <button 
                          onClick={() => openManagerReview(app)}
                          className="text-sm font-medium bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEE VIEW */}
      {user.role === 'employee' && (
        <div className="space-y-8">
          {/* Action Required */}
          <div>
            <h2 className="text-lg font-semibold text-white mb-4">Action Required</h2>
            {openCycles.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500">
                No pending self-assessments.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {openCycles.map(cycle => (
                  <div key={cycle.id} className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-xl p-6 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-brand-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="relative z-10 flex flex-col h-full">
                      <h3 className="font-semibold text-lg text-white">{cycle.title}</h3>
                      <p className="text-sm text-slate-400 mt-1 mb-6">
                        Period: {new Date(cycle.start_date).toLocaleDateString()} - {new Date(cycle.end_date).toLocaleDateString()}
                      </p>
                      <div className="mt-auto">
                        <button 
                          onClick={() => {
                            setSelectedCycle(cycle);
                            setAssessForm({ self_rating: 0, self_comments: '', kpis: { Attendance: 0, 'Task Completion': 0, Communication: 0, Teamwork: 0, 'Technical Skills': 0 } });
                            setShowSelfAssess(true);
                          }}
                          className="w-full inline-flex justify-center items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-md hover:bg-slate-200 transition-all"
                        >
                          Start Self Assessment
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* History */}
          <div>
            <h2 className="text-lg font-semibold text-white mb-4">My Appraisals</h2>
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-950/50 border-b border-slate-800">
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Cycle</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Self Rating</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Manager Rating</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Increment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {myAppraisals.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-6 py-8 text-center text-slate-500">No past appraisals found.</td>
                      </tr>
                    ) : (
                      myAppraisals.map(app => (
                        <tr key={app.id} className="hover:bg-slate-800/20 transition-colors">
                          <td className="px-6 py-4 text-sm font-medium text-white">{app.cycle_title}</td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex justify-center text-amber-400 items-center gap-1">
                              <Star className="h-4 w-4 fill-current" />
                              <span className="text-sm font-medium text-white">{app.self_rating || '-'}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex justify-center text-amber-400 items-center gap-1">
                              <Star className="h-4 w-4 fill-current" />
                              <span className="text-sm font-medium text-white">{app.manager_rating || '-'}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4"><StatusBadge status={app.status} /></td>
                          <td className="px-6 py-4 text-right text-sm font-medium text-emerald-400">
                            {app.recommended_increment_pct ? `${app.recommended_increment_pct}%` : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {showCreateCycle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h2 className="text-lg font-semibold text-white">Create Appraisal Cycle</h2>
              <button onClick={() => setShowCreateCycle(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCycle} className="p-6 space-y-4">
              <div>
                <label className="form-label">Title</label>
                <input type="text" required value={cycleForm.title} onChange={e => setCycleForm({...cycleForm, title: e.target.value})} className="form-input" placeholder="e.g. Annual Review 2025" />
              </div>
              <div>
                <label className="form-label">Year</label>
                <input type="number" required value={cycleForm.year} onChange={e => setCycleForm({...cycleForm, year: e.target.value})} className="form-input" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Start Date</label>
                  <input type="date" required value={cycleForm.start_date} onChange={e => setCycleForm({...cycleForm, start_date: e.target.value})} className="form-input" />
                </div>
                <div>
                  <label className="form-label">End Date</label>
                  <input type="date" required value={cycleForm.end_date} onChange={e => setCycleForm({...cycleForm, end_date: e.target.value})} className="form-input" />
                </div>
              </div>
              <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
                <button type="button" onClick={() => setShowCreateCycle(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Create Cycle</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSelfAssess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
              <h2 className="text-lg font-semibold text-white">Self Assessment: {selectedCycle?.title}</h2>
              <button onClick={() => setShowSelfAssess(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-6 space-y-6">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Key Performance Indicators</h3>
                {Object.keys(assessForm.kpis).map(kpi => (
                  <KPISlider 
                    key={kpi} 
                    label={kpi} 
                    value={assessForm.kpis[kpi]} 
                    onChange={(val) => setAssessForm({...assessForm, kpis: {...assessForm.kpis, [kpi]: val}})} 
                  />
                ))}
              </div>
              
              <div className="p-4 bg-slate-800/30 rounded-xl border border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-white">Overall Rating</h3>
                  <p className="text-xs text-slate-400 mt-1">Reflect on your overall performance this period</p>
                </div>
                <StarRating rating={assessForm.self_rating} setRating={(val) => setAssessForm({...assessForm, self_rating: val})} />
              </div>

              <div>
                <label className="form-label">Self Comments & Accomplishments</label>
                <textarea 
                  required 
                  value={assessForm.self_comments} 
                  onChange={e => setAssessForm({...assessForm, self_comments: e.target.value})} 
                  className="form-input min-h-[120px]" 
                  placeholder="Detail your key achievements and challenges..."
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex justify-end gap-3 shrink-0">
              <button onClick={() => setShowSelfAssess(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleSelfAssess} className="btn-primary">Submit Assessment</button>
            </div>
          </div>
        </div>
      )}

      {showManagerReview && selectedAppraisal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 shrink-0">
              <h2 className="text-lg font-semibold text-white">Manager Review: {selectedAppraisal.first_name} {selectedAppraisal.last_name}</h2>
              <button onClick={() => setShowManagerReview(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="overflow-y-auto flex-1 flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-800">
              
              {/* Employee's Submission */}
              <div className="p-6 md:w-1/2 space-y-6 bg-slate-950/30">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Employee Assessment</h3>
                  <div className="flex items-center gap-1 text-amber-400">
                    <Star className="h-4 w-4 fill-current" />
                    <span className="font-semibold text-white">{selectedAppraisal.self_rating}/5</span>
                  </div>
                </div>

                <div className="space-y-4">
                  {selectedAppraisal.kpis?.map(k => (
                    <div key={k.id} className="flex justify-between items-center text-sm">
                      <span className="text-slate-300">{k.kpi_name}</span>
                      <span className="font-medium text-white">{k.self_score} / 5</span>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Self Comments</h4>
                  <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 text-sm text-slate-300 whitespace-pre-wrap">
                    {selectedAppraisal.self_comments}
                  </div>
                </div>
              </div>

              {/* Manager's Evaluation Form */}
              <div className="p-6 md:w-1/2 space-y-6">
                <h3 className="text-sm font-semibold text-brand-400 uppercase tracking-wider">Manager Evaluation</h3>
                
                <div className="space-y-3">
                  {Object.keys(reviewForm.kpis).map(kpi => (
                    <KPISlider 
                      key={kpi} 
                      label={kpi} 
                      value={reviewForm.kpis[kpi]} 
                      onChange={(val) => setReviewForm({...reviewForm, kpis: {...reviewForm.kpis, [kpi]: val}})} 
                    />
                  ))}
                </div>

                <div className="p-4 bg-brand-500/5 rounded-xl border border-brand-500/20 flex items-center justify-between">
                  <h3 className="font-medium text-white">Overall Rating</h3>
                  <StarRating rating={reviewForm.manager_rating} setRating={(val) => setReviewForm({...reviewForm, manager_rating: val})} />
                </div>

                <div>
                  <label className="form-label">Manager Comments</label>
                  <textarea 
                    required 
                    value={reviewForm.manager_comments} 
                    onChange={e => setReviewForm({...reviewForm, manager_comments: e.target.value})} 
                    className="form-input min-h-[80px]" 
                    placeholder="Provide constructive feedback..."
                  />
                </div>

                <div>
                  <label className="form-label">Recommended Increment (%)</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      min="0" 
                      max="100" 
                      step="0.5"
                      required 
                      value={reviewForm.recommended_increment_pct} 
                      onChange={e => setReviewForm({...reviewForm, recommended_increment_pct: e.target.value})} 
                      className="form-input pr-10" 
                    />
                    <span className="absolute right-4 top-2.5 text-slate-500 font-medium">%</span>
                  </div>
                </div>
              </div>

            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex justify-end gap-3 shrink-0">
              <button onClick={() => setShowManagerReview(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleManagerReview} className="btn-primary">Submit Review</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Appraisals;
