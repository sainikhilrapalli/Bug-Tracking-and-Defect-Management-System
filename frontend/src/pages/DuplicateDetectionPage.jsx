import React, { useEffect, useState } from 'react';
import { CopyCheck, Link2, Search } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { SeverityBadge, StatusBadge } from '../components/Badges';

export default function DuplicateDetectionPage() {
  const { addToast } = useToast();
  const [bugs, setBugs] = useState([]);
  const [selectedBugId, setSelectedBugId] = useState('');
  const [customText, setCustomText] = useState('');
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get('/api/bugs?page=1&page_size=100')
      .then((res) => {
        setBugs(res.data.items);
        if (res.data.items.length > 0) {
          setSelectedBugId(String(res.data.items[0].id));
        }
      })
      .catch(() => {});
  }, []);

  const runScanForBug = async () => {
    const bug = bugs.find((b) => String(b.id) === selectedBugId);
    if (!bug) return;
    setLoading(true);
    try {
      const res = await api.post('/api/ai/detect-duplicates', {
        title: bug.title,
        description: bug.description,
        error_log: bug.error_log || '',
        steps_to_reproduce: bug.steps_to_reproduce || '',
        exclude_bug_id: bug.id,
      });
      setMatches(res.data.matches);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const runCustomScan = async (e) => {
    e.preventDefault();
    if (!customText.trim()) return;
    setLoading(true);
    try {
      const res = await api.post('/api/ai/detect-duplicates', {
        title: '',
        description: customText,
      });
      setMatches(res.data.matches);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const markAsDuplicate = async (originalBugId, similarityScore) => {
    if (!selectedBugId) {
      addToast('Select a target bug report above to mark as duplicate.', 'error');
      return;
    }
    try {
      await api.post(`/api/bugs/${selectedBugId}/duplicate`, {
        original_bug_id: originalBugId,
        similarity_score: similarityScore,
      });
      addToast('Bug marked as Duplicate and linked to original bug in database.', 'success');
      const refreshed = await api.get('/api/bugs?page=1&page_size=100');
      setBugs(refreshed.data.items);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Duplicate Bug Detection</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Compare bug reports against PostgreSQL records using TF-IDF vectorization and cosine similarity, and link confirmed duplicates.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <CopyCheck className="w-4 h-4 text-blue-600" /> Compare Existing Bug Report
          </h3>
          <select
            value={selectedBugId}
            onChange={(e) => setSelectedBugId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {bugs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.bug_code} — {b.title} ({b.status})
              </option>
            ))}
          </select>
          <button
            onClick={runScanForBug}
            disabled={loading || !selectedBugId}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            {loading ? 'Scanning...' : 'Find Similar Database Bugs'}
          </button>
        </div>

        <form
          onSubmit={runCustomScan}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Search className="w-4 h-4 text-blue-600" /> Check Draft Bug Description
          </h3>
          <textarea
            rows={2}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Paste a new bug summary or error message to check for duplicates..."
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            Compare Against Database
          </button>
        </form>
      </div>

      {/* Results */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <h3 className="text-sm font-bold mb-4">Similarity Matches (TF-IDF + Cosine Similarity)</h3>
        {matches.length === 0 ? (
          <p className="text-sm text-slate-500">
            Run a comparison above to see matching bug IDs and similarity percentages.
          </p>
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div
                key={m.bug_id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                      {m.bug_code}
                    </span>
                    <span className="font-semibold text-sm">{m.title}</span>
                    <SeverityBadge severity={m.severity} />
                    <StatusBadge status={m.status} />
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-lg font-bold text-blue-700 dark:text-blue-400">
                      {m.similarity_percent}%
                    </span>
                    <span className="block text-[11px] text-slate-500">Cosine Similarity</span>
                  </div>
                  {selectedBugId && String(m.bug_id) !== selectedBugId && (
                    <button
                      onClick={() => markAsDuplicate(m.bug_id, m.similarity_score)}
                      className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Mark Selected as Duplicate
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
