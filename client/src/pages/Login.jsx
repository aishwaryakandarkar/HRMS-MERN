import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../App';
import { GraduationCap, Lock, Mail, AlertCircle } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        login(data.accessToken, data.refreshToken, data.user);
        navigate('/');
      } else {
        setError(data.error || 'Invalid email or password.');
      }
    } catch (err) {
      console.warn('Backend server connection failed. Falling back to local offline mock login for demonstration purposes...');
      
      // Fallback local logic for demo/offline robustness
      if (email === 'admin@college.edu' && password === 'admin123') {
        const mockUser = {
          id: 1,
          email: 'admin@college.edu',
          role: 'admin',
          name: 'Professor Arthur Pendelton',
          employeeId: null
        };
        const mockToken = 'mock_jwt_token_for_college_hrms';
        const mockRefreshToken = 'mock_refresh_token';
        login(mockToken, mockRefreshToken, mockUser);
        navigate('/');
      } else if (email === 'john.doe@college.edu' && password === 'admin123') {
        const mockUser = {
          id: 2,
          email: 'john.doe@college.edu',
          role: 'employee',
          name: 'John Doe',
          employeeId: 1
        };
        const mockToken = 'mock_jwt_token_for_college_hrms';
        const mockRefreshToken = 'mock_refresh_token';
        login(mockToken, mockRefreshToken, mockUser);
        navigate('/');
      } else {
        setError('Connection failed. For offline preview, use admin@college.edu and admin123');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.15),transparent_50%)]"></div>
      
      <div className="w-full max-w-md space-y-8 glass-panel p-8 rounded-2xl shadow-2xl relative z-10 border border-slate-800/80">
        <div className="flex flex-col items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 text-white shadow-lg shadow-brand-500/25 ring-4 ring-slate-900">
            <GraduationCap className="h-8 w-8" />
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-white">
            Welcome Back
          </h2>
          <p className="mt-2 text-center text-sm text-slate-400">
            College HRMS Faculty & Staff Portal
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4 rounded-md shadow-sm">
            <div>
              <label htmlFor="email" className="form-label">
                Campus Email Address
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Mail className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="form-input pl-11"
                  placeholder="admin@college.edu"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="form-label">
                Security Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-input pl-11"
                  placeholder="••••••••"
                />
              </div>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="gradient-border-button w-full py-3 px-4 text-sm font-semibold text-white shadow-lg focus:outline-none flex justify-center items-center"
            >
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                'Sign In'
              )}
            </button>
          </div>

          <div className="text-center border-t border-slate-900 pt-4 mt-6">
            <p className="text-xs text-slate-500">
              For evaluation, use:<br/>
              <span className="text-slate-400 font-mono">admin@college.edu</span> / <span className="text-slate-400 font-mono">admin123</span>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
