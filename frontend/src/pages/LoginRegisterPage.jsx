import React, { useState } from 'react';
import { ShieldAlert, Lock, Mail, User, Briefcase, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiError } from '../api/client';
import api from '../api/client';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@bugsense.ai' },
  { label: 'Project Manager', email: 'pm@bugsense.ai' },
  { label: 'Developer', email: 'elena.dev@bugsense.ai' },
  { label: 'Tester', email: 'tester@bugsense.ai' },
];

export default function LoginRegisterPage() {
  const { login, register } = useAuth();
  const { addToast } = useToast();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Tester',
    expertise: '',
    new_password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        addToast('Signed in successfully.', 'success');
      } else if (mode === 'register') {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          expertise: form.expertise,
        });
        addToast('Account created and signed in.', 'success');
      } else {
        const res = await api.post('/api/auth/forgot-password', {
          email: form.email,
          new_password: form.new_password || undefined,
        });
        addToast(res.data.message, 'success');
        if (res.data.status === 'updated') setMode('login');
      }
    } catch (err) {
      addToast(getApiError(err, 'Authentication failed.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email) => {
    setMode('login');
    setForm((prev) => ({ ...prev, email, password: 'Demo@123' }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-blue-950 flex items-center justify-center p-4">
      <div className="max-w-5xl w-full grid lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-white dark:bg-slate-900">
        {/* Left Brand Panel */}
        <div className="bg-navy-800 text-white p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">BugSense AI</h1>
                <p className="text-xs text-blue-200">NLP • Deep Learning • Knowledge Management</p>
              </div>
            </div>
            <h2 className="text-2xl font-bold leading-snug mb-3">
              Intelligent Bug Tracking & Automated Triage Platform
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Combining modern bug lifecycle management, TF-IDF duplicate detection, NLP severity
              classification, Bi-LSTM + Attention readiness, and a reusable software knowledge base.
            </p>
            <div className="space-y-2.5 text-xs text-blue-100/90">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <strong>4 Role Workspaces:</strong> Admin, Project Manager, Developer, Tester
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <strong>PostgreSQL + FastAPI:</strong> Full CRUD, audit history, and real-time analytics
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-300 mb-2">
              Quick Demo Accounts (Password: Demo@123)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="text-left px-3 py-2 rounded-xl bg-white/10 hover:bg-blue-600/80 transition text-xs"
                >
                  <span className="font-semibold block">{acc.label}</span>
                  <span className="text-[11px] text-blue-200 truncate block">{acc.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex gap-2 mb-6 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {['login', 'register', 'forgot'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg capitalize transition ${
                  mode === tab
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab === 'forgot' ? 'Forgot Password' : tab === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Enter full name"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {mode !== 'forgot' ? (
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                  New Password (Local Reset)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={form.new_password}
                    onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                    placeholder="Enter new password"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Role
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="Tester">Tester</option>
                    <option value="Developer">Developer</option>
                    <option value="Project Manager">Project Manager</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Expertise (Optional)
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={form.expertise}
                      onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                      placeholder="React, SQL, Auth..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md transition disabled:opacity-60"
            >
              {submitting
                ? 'Processing...'
                : mode === 'login'
                ? 'Sign In to Dashboard'
                : mode === 'register'
                ? 'Create Account'
                : 'Reset Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
