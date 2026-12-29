import React, { useEffect, useState } from 'react';
import { Download, Filter } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';

const COLORS = ['#1d4ed8', '#dc2626', '#10b981', '#f59e0b', '#7c3aed', '#0ea5e9', '#64748b'];

export default function BugAnalyticsPage() {
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ start_date: '', end_date: '', project_id: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (filters.project_id) params.project_id = Number(filters.project_id);
      const res = await api.get('/api/analytics/overview', { params });
      setData(res.data);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/api/projects').then((r) => setProjects(r.data)).catch(() => {});
    loadAnalytics();
  }, []);

  const downloadCsv = async () => {
    try {
      const params = {};
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (filters.project_id) params.project_id = Number(filters.project_id);
      const res = await api.get('/api/analytics/export', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'bug_analytics_report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast('CSV report downloaded.', 'success');
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bug Analytics & Quality Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Interactive charts across months, severity, category, project, developer, resolution time, and duplicate rate.
          </p>
        </div>
        <button
          onClick={downloadCsv}
          className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold inline-flex items-center gap-2 self-start"
        >
          <Download className="w-4 h-4" /> Download CSV Report
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs font-semibold block mb-1">Start Date</label>
          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="text-xs font-semibold block mb-1">End Date</label>
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="text-xs font-semibold block mb-1">Project</label>
          <select
            value={filters.project_id}
            onChange={(e) => setFilters({ ...filters, project_id: e.target.value })}
            className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.project_name}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={loadAnalytics}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <Filter className="w-4 h-4" /> Apply Filters
        </button>
      </div>

      {loading || !data ? (
        <div className="p-10 text-center text-sm text-slate-500">Generating analytics...</div>
      ) : (
        <>
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Filtered Total Bugs</span>
              <p className="text-2xl font-bold mt-1">{data.total_bugs}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Average Resolution Time</span>
              <p className="text-2xl font-bold mt-1">{data.avg_resolution_hours} hrs</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Duplicate Bug Percentage</span>
              <p className="text-2xl font-bold mt-1 text-purple-600">{data.duplicate_percentage}%</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Duplicate Reports</span>
              <p className="text-2xl font-bold mt-1">{data.duplicate_count}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold mb-3">Total Bugs by Month</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthly}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="reported" stroke="#1d4ed8" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="resolved" stroke="#10b981" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold mb-3">Resolved vs Unresolved Bugs</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.resolved_vs_unresolved} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                      <Cell fill="#10b981" />
                      <Cell fill="#f59e0b" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold mb-3">Bugs by Category</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.by_category}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold mb-3">Bugs by Project</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.by_project} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                      {data.by_project.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 lg:col-span-2">
              <h3 className="text-sm font-bold mb-3">Bugs & Average Resolution Hours by Developer</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.developers}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="assigned" fill="#1d4ed8" name="Assigned" />
                    <Bar dataKey="resolved" fill="#10b981" name="Resolved" />
                    <Bar dataKey="avg_resolution_hours" fill="#7c3aed" name="Avg Resolution (hrs)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
