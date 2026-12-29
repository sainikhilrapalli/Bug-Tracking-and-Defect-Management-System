import React, { useEffect, useState } from 'react';
import {
  X,
  Clock,
  MessageSquare,
  Paperclip,
  Sparkles,
  UserCheck,
  Send,
  Upload,
} from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PriorityBadge, SeverityBadge, StatusBadge } from './Badges';

const TRANSITIONS = {
  New: ['Open', 'Assigned', 'Duplicate', 'Rejected', 'Deferred'],
  Open: ['Assigned', 'In Progress', 'Duplicate', 'Rejected', 'Deferred', 'Closed'],
  Assigned: ['In Progress', 'Open', 'Duplicate', 'Rejected', 'Deferred'],
  'In Progress': ['Fixed', 'Assigned', 'Deferred', 'Duplicate', 'Rejected'],
  Fixed: ['Pending Retest', 'Verified', 'Reopened', 'Closed'],
  'Pending Retest': ['Verified', 'Reopened', 'Closed'],
  Verified: ['Closed', 'Reopened'],
  Closed: ['Reopened'],
  Reopened: ['Open', 'Assigned', 'In Progress', 'Duplicate', 'Rejected', 'Deferred'],
  Duplicate: ['Reopened', 'Closed'],
  Rejected: ['Reopened', 'Closed'],
  Deferred: ['Open', 'Assigned', 'Reopened', 'Closed'],
};

export default function BugDetailModal({ bugId, onClose, onUpdated }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [bug, setBug] = useState(null);
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [selectedDev, setSelectedDev] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const [bugRes, devRes] = await Promise.all([
        api.get(`/api/bugs/${bugId}`),
        api.get('/api/users?role=Developer&active_only=true'),
      ]);
      setBug(bugRes.data);
      setDevelopers(devRes.data);
      setSelectedDev(bugRes.data.assigned_developer_id ? String(bugRes.data.assigned_developer_id) : '');
      const allowed = TRANSITIONS[bugRes.data.status] || [];
      setNextStatus(allowed[0] || '');
    } catch (err) {
      addToast(getApiError(err, 'Failed to load bug details.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (bugId) loadDetail();
  }, [bugId]);

  const handleStatusChange = async (e) => {
    e.preventDefault();
    if (!nextStatus) return;
    setSubmitting(true);
    try {
      const res = await api.patch(`/api/bugs/${bugId}/status`, {
        status: nextStatus,
        resolution_notes: resolutionNotes || undefined,
      });
      setBug(res.data);
      setResolutionNotes('');
      const allowed = TRANSITIONS[res.data.status] || [];
      setNextStatus(allowed[0] || '');
      addToast(`Status updated to ${res.data.status}`, 'success');
      onUpdated?.();
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssign = async () => {
    setSubmitting(true);
    try {
      const res = await api.patch(`/api/bugs/${bugId}/assign`, {
        assigned_developer_id: selectedDev ? Number(selectedDev) : null,
      });
      setBug(res.data);
      addToast('Developer assignment updated.', 'success');
      onUpdated?.();
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/api/bugs/${bugId}/comments`, { comment: commentText });
      setCommentText('');
      addToast('Comment added.', 'success');
      await loadDetail();
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      await api.post(`/api/bugs/${bugId}/attachments`, form);
      addToast('Attachment uploaded.', 'success');
      await loadDetail();
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  if (!bugId) return null;

  const canAssign = ['Admin', 'Project Manager', 'Developer'].includes(user?.role);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">
              {bug?.bug_code || 'Loading...'}
            </span>
            <h2 className="text-lg font-bold mt-0.5">{bug?.title || 'Bug Details'}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !bug ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading bug details...</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Metadata Pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={bug.status} />
              <SeverityBadge severity={bug.severity} />
              <PriorityBadge priority={bug.priority} />
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                {bug.category}
              </span>
              <span className="text-xs text-slate-500">
                Project: <strong>{bug.project_name}</strong>
              </span>
              <span className="text-xs text-slate-500">
                Reporter: <strong>{bug.reporter_name || 'N/A'}</strong>
              </span>
            </div>

            {/* AI Prediction Banner (kept separate from user values) */}
            {bug.latest_prediction && (
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-800 dark:text-blue-300 mb-1">
                  <Sparkles className="w-4 h-4" />
                  Stored AI Triage Prediction (Separate from User-Confirmed Fields)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Predicted Category</span>
                    <strong>{bug.latest_prediction.predicted_category}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Predicted Severity</span>
                    <strong>{bug.latest_prediction.predicted_severity}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Recommended Dev</span>
                    <strong>{bug.latest_prediction.recommended_developer_name || 'None'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Confidence / Model</span>
                    <strong>
                      {Math.round(bug.latest_prediction.confidence_score * 100)}% ({bug.latest_prediction.model_version})
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* Description & Repro */}
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold uppercase text-slate-500 mb-1">Description</h4>
                  <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">{bug.description}</p>
                </div>
                {bug.steps_to_reproduce && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase text-slate-500 mb-1">Steps to Reproduce</h4>
                    <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">{bug.steps_to_reproduce}</p>
                  </div>
                )}
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                  <div>
                    <span className="text-slate-500 block">Operating System</span>
                    <strong>{bug.operating_system || 'Unspecified'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Browser</span>
                    <strong>{bug.browser || 'Unspecified'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Expected Result</span>
                    <span className="text-slate-700 dark:text-slate-300">{bug.expected_result || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Actual Result</span>
                    <span className="text-slate-700 dark:text-slate-300">{bug.actual_result || '—'}</span>
                  </div>
                </div>
                {bug.error_log && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase text-slate-500 mb-1">Error Logs</h4>
                    <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto">
                      {bug.error_log}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            {/* Workflow Actions: Status & Developer Assignment */}
            <div className="grid md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <form onSubmit={handleStatusChange} className="space-y-2">
                <label className="text-xs font-semibold uppercase text-slate-500 block">
                  Lifecycle Status Transition
                </label>
                <div className="flex gap-2">
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {(TRANSITIONS[bug.status] || []).map((st) => (
                      <option key={st} value={st}>
                        Move to: {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={submitting || !nextStatus}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
                  >
                    Update
                  </button>
                </div>
                <input
                  type="text"
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Optional resolution / transition notes..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </form>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" /> Assigned Developer
                </label>
                <div className="flex gap-2">
                  <select
                    disabled={!canAssign}
                    value={selectedDev}
                    onChange={(e) => setSelectedDev(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60"
                  >
                    <option value="">Unassigned</option>
                    {developers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {canAssign && (
                    <button
                      type="button"
                      onClick={handleAssign}
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-sm font-medium"
                    >
                      Assign
                    </button>
                  )}
                </div>
                {bug.duplicates?.length > 0 && (
                  <p className="text-xs text-purple-700 dark:text-purple-300">
                    Linked Duplicate: {bug.duplicates.map((d) => `${d.bug_code} (${d.similarity_percent}%)`).join(', ')}
                  </p>
                )}
              </div>
            </div>

            {/* Attachments & Screenshot */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" /> Attachments & Screenshots ({bug.attachments.length})
                </h4>
                <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
                  <Upload className="w-3.5 h-3.5" /> Upload File
                  <input type="file" className="hidden" onChange={handleAttachmentUpload} />
                </label>
              </div>
              {bug.screenshot_path && (
                <div className="mb-2">
                  <img
                    src={bug.screenshot_path}
                    alt="Bug Screenshot"
                    className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
                  />
                </div>
              )}
              {bug.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {bug.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.file_path}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      {att.file_name}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Comments & History side by side */}
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5 mb-2">
                  <MessageSquare className="w-3.5 h-3.5" /> Discussion & Comments ({bug.comments.length})
                </h4>
                <form onSubmit={handleComment} className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add developer or QA comment..."
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {bug.comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                      <div className="flex justify-between text-slate-500 mb-1">
                        <strong>
                          {c.author_name} ({c.author_role})
                        </strong>
                        <span>{new Date(c.created_at).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200">{c.comment}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5 mb-2">
                  <Clock className="w-3.5 h-3.5" /> Audit & Status History ({bug.history.length})
                </h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {bug.history.map((h) => (
                    <div key={h.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {h.old_status ? `${h.old_status} → ${h.new_status}` : `Created (${h.new_status})`}
                        </span>
                        <span className="text-slate-400">{new Date(h.changed_at).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{h.change_description}</p>
                      <span className="text-[11px] text-slate-400">By {h.actor_name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
