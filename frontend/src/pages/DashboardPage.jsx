import React, { useEffect, useState } from 'react';
import {
  Bug,
  FolderOpen,
  CheckCircle2,
  AlertOctagon,
  Flame,
  Hourglass,
  UserCheck,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import BugDetailModal from '../components/BugDetailModal';

const SEVERITY_COLORS = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#d97706',
  Low: '#64748b',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [severityData, setSeverityData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [devData, setDevData] = useState([]);
  const [selectedBugId, setSelectedBugId] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, sevRes, monRes, devRes] = await Promise.all([
        api.get('/api/analytics/dashboard'),
        api.get('/api/analytics/severity'),
        api.get('/api/analytics/monthly'),
        api.get('/api/analytics/developers'),
      ]);
      setDashboard(dashRes.data);
      setSeverityData(sevRes.data);
      setMonthlyData(monRes.data);
      setDevData(devRes.data);
    } catch (err) {
      addToast(getApiError(err, 'Failed to load dashboard metrics.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading || !dashboard) {
    return (
      <div className="p-12 text-center text-sm text-slate-500">
        Loading real-time dashboard statistics from database...
      </div>
    );
  }

  const k = dashboard.kpis;
  const kpiCards = [
    { label: 'Total Bugs', value: k.total_bugs, icon: Bug, color: 'text-blue-700 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300' },
    { label: 'Open Bugs', value: k.open_bugs, icon: FolderOpen, color: 'text-sky-700 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-300' },
    { label: 'Closed Bugs', value: k.closed_bugs, icon: CheckCircle2, color: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' },
    { label: 'Critical Bugs', value: k.critical_bugs, icon: AlertOctagon, color: 'text-red-700 bg-red-50 dark:bg-red-950/60 dark:text-red-300' },
    { label: 'High Priority', value: k.high_priority_bugs, icon: Flame, color: 'text-orange-700 bg-orange-50 dark:bg-orange-950/60 dark:text-orange-300' },
    { label: 'Pending Bugs', value: k.pending_bugs, icon: Hourglass, color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300' },
    { label: 'Assigned Bugs', value: k.assigned_bugs, icon: UserCheck, color: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300' },
    { label: 'Resolved Bugs', value: k.resolved_bugs, icon: ShieldCheck, color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {user?.role} Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live bug tracking metrics, NLP triage insights, and engineering workload from database.
          </p>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm"
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold">{card.value}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{card.label}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Bug Severity Pie Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4">Bug Severity Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                  label
                >
                  {severityData.map((entry) => (
                    <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || '#1d4ed8'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Bug Report Graph */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4">Monthly Bug Reports vs Resolved</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="reported" stroke="#1d4ed8" strokeWidth={2.5} name="Reported" />
                <Line type="monotone" dataKey="resolved" stroke="#10b981" strokeWidth={2.5} name="Resolved" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bug Status Distribution */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4">Bug Status Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.status_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#1e40af" radius={[6, 6, 0, 0]} name="Bugs" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Developer Performance Graph */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4">Developer Performance & Workload</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={devData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="assigned" fill="#1d4ed8" radius={[4, 4, 0, 0]} name="Assigned" />
                <Bar dataKey="resolved" fill="#10b981" radius={[4, 4, 0, 0]} name="Resolved" />
                <Bar dataKey="pending" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Pending" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Bug Reports & Recent Activities */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4">Recent Bug Reports</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dashboard.recent_bugs.map((b) => (
              <div
                key={b.id}
                onClick={() => setSelectedBugId(b.id)}
                className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">
                      {b.bug_code}
                    </span>
                    <span className="text-sm font-medium truncate">{b.title}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {b.project_name} • {b.category}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge severity={b.severity} />
                  <StatusBadge status={b.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" /> Recent Audit Activities
          </h3>
          <div className="space-y-3">
            {dashboard.recent_activities.map((act) => (
              <div
                key={act.id}
                onClick={() => setSelectedBugId(act.bug_id)}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs cursor-pointer hover:border-blue-400 border border-transparent transition"
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-blue-700 dark:text-blue-400">
                    {act.bug_code} • {act.old_status ? `${act.old_status} → ${act.new_status}` : act.new_status}
                  </span>
                  <span className="text-slate-400">{new Date(act.changed_at).toLocaleString()}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{act.change_description}</p>
                <span className="text-[11px] text-slate-400">By {act.actor_name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedBugId && (
        <BugDetailModal
          bugId={selectedBugId}
          onClose={() => setSelectedBugId(null)}
          onUpdated={loadDashboard}
        />
      )}
    </div>
  );
}
