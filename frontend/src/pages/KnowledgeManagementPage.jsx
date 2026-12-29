import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Search, X, Trash2 } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function KnowledgeManagementPage() {
  const { addToast } = useToast();
  const [articles, setArticles] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    bug_id: '',
    title: '',
    problem_description: '',
    root_cause: '',
    solution: '',
    resolution_steps: '',
    developer_notes: '',
    keywords: '',
  });

  const loadKnowledge = async (q = '') => {
    setLoading(true);
    try {
      const endpoint = q.trim() ? `/api/knowledge/search?q=${encodeURIComponent(q.trim())}` : '/api/knowledge';
      const res = await api.get(endpoint);
      setArticles(res.data);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKnowledge();
    api.get('/api/bugs?page=1&page_size=100').then((r) => setBugs(r.data.items)).catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/knowledge', {
        ...form,
        bug_id: form.bug_id ? Number(form.bug_id) : null,
      });
      addToast('Knowledge base solution saved to PostgreSQL.', 'success');
      setShowModal(false);
      setForm({
        bug_id: '',
        title: '',
        problem_description: '',
        root_cause: '',
        solution: '',
        resolution_steps: '',
        developer_notes: '',
        keywords: '',
      });
      loadKnowledge(query);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/knowledge/${id}`);
      addToast('Article deleted.', 'success');
      loadKnowledge(query);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Knowledge Management Repository</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search historical bug root causes, verified solutions, resolution steps, and reusable engineering notes.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Add Solution Article
        </button>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadKnowledge(query);
        }}
        className="flex gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search root causes, solutions, keywords (e.g., JWT, deadlock, Recharts)..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-navy-800 text-white text-sm font-medium">
          Search
        </button>
      </form>

      {/* Articles List */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Searching knowledge base...</div>
      ) : articles.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          No knowledge articles found.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {articles.map((art) => (
            <div
              key={art.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    {art.bug_code && (
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        Related: {art.bug_code}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base">{art.title}</h3>
                </div>
                <button
                  onClick={() => handleDelete(art.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                  title="Delete article"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-500 uppercase">Problem:</span>
                  <p className="text-slate-700 dark:text-slate-300 mt-0.5">{art.problem_description}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 uppercase">Root Cause:</span>
                  <p className="text-slate-700 dark:text-slate-300 mt-0.5">{art.root_cause}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300 uppercase">Verified Solution:</span>
                  <p className="text-emerald-900 dark:text-emerald-200 mt-0.5">{art.solution}</p>
                </div>
                {art.resolution_steps && (
                  <div>
                    <span className="font-semibold text-slate-500 uppercase">Resolution Steps:</span>
                    <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300 mt-0.5">
                      {art.resolution_steps}
                    </p>
                  </div>
                )}
                {art.developer_notes && (
                  <p className="text-slate-500 italic">Notes: {art.developer_notes}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                <span>By {art.author_name}</span>
                {art.keywords && <span className="font-mono">{art.keywords}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-3 shadow-xl"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">Document Bug Solution in Knowledge Base</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Article Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Related Bug (Optional)</label>
                <select
                  value={form.bug_id}
                  onChange={(e) => setForm({ ...form, bug_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">None</option>
                  {bugs.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bug_code} — {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Keywords</label>
                <input
                  value={form.keywords}
                  onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                  placeholder="jwt, auth, sql, cache"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Problem Description *</label>
                <textarea
                  required
                  rows={2}
                  value={form.problem_description}
                  onChange={(e) => setForm({ ...form, problem_description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Root Cause *</label>
                <textarea
                  required
                  rows={2}
                  value={form.root_cause}
                  onChange={(e) => setForm({ ...form, root_cause: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Solution *</label>
                <textarea
                  required
                  rows={2}
                  value={form.solution}
                  onChange={(e) => setForm({ ...form, solution: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Resolution Steps</label>
                <textarea
                  rows={2}
                  value={form.resolution_steps}
                  onChange={(e) => setForm({ ...form, resolution_steps: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Developer Notes</label>
                <textarea
                  rows={2}
                  value={form.developer_notes}
                  onChange={(e) => setForm({ ...form, developer_notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
                Save Article
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
