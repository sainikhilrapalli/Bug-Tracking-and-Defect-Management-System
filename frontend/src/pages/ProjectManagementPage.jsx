import React, { useEffect, useState } from 'react';
import { FolderKanban, Plus, UserPlus, BarChart2, X, Trash2 } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProjectManagementPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedAnalytics, setSelectedAnalytics] = useState(null);
  const [memberPick, setMemberPick] = useState({});
  const [form, setForm] = useState({
    project_name: '',
    description: '',
    start_date: '',
    end_date: '',
    project_status: 'Active',
  });

  const canManage = ['Admin', 'Project Manager'].includes(user?.role);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, uRes] = await Promise.all([api.get('/api/projects'), api.get('/api/users?active_only=true')]);
      setProjects(pRes.data);
      setUsers(uRes.data);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/projects', {
        ...form,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      });
      addToast('Project created in PostgreSQL.', 'success');
      setShowCreate(false);
      setForm({ project_name: '', description: '', start_date: '', end_date: '', project_status: 'Active' });
      loadData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const handleAddMember = async (projectId) => {
    const uid = memberPick[projectId];
    if (!uid) return;
    try {
      await api.post(`/api/projects/${projectId}/members`, { user_id: Number(uid) });
      addToast('Team member added to project.', 'success');
      loadData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const handleStatusChange = async (project, newStatus) => {
    try {
      await api.put(`/api/projects/${project.id}`, { project_status: newStatus });
      addToast(`Project status updated to ${newStatus}.`, 'success');
      loadData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const viewProjectAnalytics = async (projectId) => {
    try {
      const res = await api.get(`/api/projects/${projectId}/analytics`);
      setSelectedAnalytics(res.data);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const handleDeleteProject = async (project) => {
    try {
      await api.delete(`/api/projects/${project.id}`);
      addToast(`Deleted project ${project.project_name}.`, 'success');
      loadData();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Project Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create projects, manage team members, track resolution progress, and inspect project-level bug breakdowns.
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 self-start"
          >
            <Plus className="w-4 h-4" /> New Project
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading projects...</div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FolderKanban className="w-5 h-5 text-blue-600 shrink-0" />
                    <h3 className="font-bold text-base">{p.project_name}</h3>
                  </div>
                  {canManage ? (
                    <select
                      value={p.project_status}
                      onChange={(e) => handleStatusChange(p, e.target.value)}
                      className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="Planning">Planning</option>
                      <option value="Active">Active</option>
                      <option value="On Hold">On Hold</option>
                      <option value="Completed">Completed</option>
                      <option value="Archived">Archived</option>
                    </select>
                  ) : (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {p.project_status}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">{p.description}</p>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Resolution Progress</span>
                    <span className="font-bold">{p.progress_percent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${p.progress_percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1.5">
                    <span>Total: {p.total_bugs}</span>
                    <span>Open: {p.open_bugs}</span>
                    <span>Resolved: {p.resolved_bugs}</span>
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    Team Members ({p.members.length})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {p.members.map((m) => (
                      <span
                        key={m.id}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800"
                      >
                        {m.name} ({m.role})
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {canManage && (
                  <div className="flex gap-2">
                    <select
                      value={memberPick[p.id] || ''}
                      onChange={(e) => setMemberPick({ ...memberPick, [p.id]: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="">Add member...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.role})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleAddMember(p.id)}
                      className="px-3 py-1.5 rounded-lg bg-navy-800 text-white text-xs font-medium inline-flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => viewProjectAnalytics(p.id)}
                    className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    <BarChart2 className="w-3.5 h-3.5" /> Project Analytics
                  </button>
                  {canManage && (
                    <button
                      onClick={() => handleDeleteProject(p)}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">Create New Project</h3>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Project Name *</label>
              <input
                required
                value={form.project_name}
                onChange={(e) => setForm({ ...form, project_name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Start Date</label>
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">End Date</label>
                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Project Analytics Modal */}
      {selectedAnalytics && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">{selectedAnalytics.project_name} — Analytics</h3>
              <button onClick={() => setSelectedAnalytics(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm">
              Total Project Bugs: <strong>{selectedAnalytics.total_bugs}</strong>
            </p>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <strong className="block mb-1">By Severity</strong>
                {selectedAnalytics.by_severity.map((i) => (
                  <div key={i.name} className="flex justify-between">
                    <span>{i.name}</span>
                    <strong>{i.value}</strong>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <strong className="block mb-1">By Status</strong>
                {selectedAnalytics.by_status.map((i) => (
                  <div key={i.name} className="flex justify-between">
                    <span>{i.name}</span>
                    <strong>{i.value}</strong>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <strong className="block mb-1">By Category</strong>
                {selectedAnalytics.by_category.map((i) => (
                  <div key={i.name} className="flex justify-between">
                    <span className="truncate">{i.name}</span>
                    <strong>{i.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
