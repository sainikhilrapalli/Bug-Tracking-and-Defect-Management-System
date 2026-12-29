import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, SeverityBadge, StatusBadge } from '../components/Badges';
import BugDetailModal from '../components/BugDetailModal';

const STATUSES = [
  'New', 'Open', 'Assigned', 'In Progress', 'Fixed',
  'Pending Retest', 'Verified', 'Closed', 'Reopened', 'Duplicate', 'Rejected', 'Deferred',
];

export default function BugManagementPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [searchParams] = useSearchParams();

  const [bugs, setBugs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [detailBugId, setDetailBugId] = useState(null);
  const [editBug, setEditBug] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadBugs = async () => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: 10,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;
      if (projectFilter) params.project_id = Number(projectFilter);

      const res = await api.get('/api/bugs', { params });
      setBugs(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      addToast(getApiError(err, 'Failed to load bugs.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/api/projects').then((r) => setProjects(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadBugs();
  }, [page, statusFilter, severityFilter, projectFilter, sortBy, sortOrder]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/api/bugs/${editBug.id}`, {
        title: editBug.title,
        description: editBug.description,
        category: editBug.category,
        severity: editBug.severity,
        priority: editBug.priority,
      });
      addToast(`Updated ${editBug.bug_code}.`, 'success');
      setEditBug(null);
      loadBugs();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/api/bugs/${deleteTarget.id}`);
      addToast(`Deleted ${deleteTarget.bug_code}.`, 'success');
      setDeleteTarget(null);
      loadBugs();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const canDelete = (bug) =>
    ['Admin', 'Project Manager'].includes(user?.role) ||
    (user?.role === 'Tester' && bug.reporter_id === user.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bug Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, sort, triage, and manage bug lifecycle states in PostgreSQL ({total} records).
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadBugs())}
              placeholder="Search code, title, description..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <button
            onClick={() => {
              setPage(1);
              loadBugs();
            }}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            Search
          </button>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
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

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {[
                  ['bug_code', 'Bug ID'],
                  ['title', 'Bug Title'],
                  [null, 'Project'],
                  ['category', 'Category'],
                  ['severity', 'Severity'],
                  ['priority', 'Priority'],
                  [null, 'Assigned Dev'],
                  ['status', 'Status'],
                  ['created_at', 'Reported Date'],
                ].map(([col, label]) => (
                  <th key={label} className="px-4 py-3 font-semibold whitespace-nowrap">
                    {col ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-blue-600"
                      >
                        {label}
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    Loading bug reports...
                  </td>
                </tr>
              ) : bugs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                    No bugs match the selected filters.
                  </td>
                </tr>
              ) : (
                bugs.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="px-4 py-3 font-mono font-bold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {b.bug_code}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        onClick={() => setDetailBugId(b.id)}
                        className="font-medium text-left hover:text-blue-600 line-clamp-1"
                      >
                        {b.title}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {b.project_name}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{b.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SeverityBadge severity={b.severity} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PriorityBadge priority={b.priority} />
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {b.assigned_developer_name || <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(b.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setDetailBugId(b.id)}
                          title="View / Status / Assign"
                          className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950 text-blue-600"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditBug({ ...b })}
                          title="Edit Bug"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {canDelete(b) && (
                          <button
                            onClick={() => setDeleteTarget(b)}
                            title="Delete Bug"
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950 text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {page} of {totalPages} ({total} total bugs)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* View / Lifecycle Modal */}
      {detailBugId && (
        <BugDetailModal
          bugId={detailBugId}
          onClose={() => setDetailBugId(null)}
          onUpdated={loadBugs}
        />
      )}

      {/* Edit Modal */}
      {editBug && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">Edit {editBug.bug_code}</h3>
              <button type="button" onClick={() => setEditBug(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Title</label>
              <input
                required
                value={editBug.title}
                onChange={(e) => setEditBug({ ...editBug, title: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Description</label>
              <textarea
                required
                rows={4}
                value={editBug.description}
                onChange={(e) => setEditBug({ ...editBug, description: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Severity</label>
                <select
                  value={editBug.severity}
                  onChange={(e) => setEditBug({ ...editBug, severity: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Priority</label>
                <select
                  value={editBug.priority}
                  onChange={(e) => setEditBug({ ...editBug, priority: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Category</label>
                <input
                  value={editBug.category}
                  onChange={(e) => setEditBug({ ...editBug, category: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditBug(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-base text-red-600">Confirm Bug Deletion</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to permanently delete{' '}
              <strong>{deleteTarget.bug_code}</strong> ({deleteTarget.title})? This removes its history and comments.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
              >
                Delete Bug
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
