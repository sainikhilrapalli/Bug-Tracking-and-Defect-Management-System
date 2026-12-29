import React, { useEffect, useState } from 'react';
import { Users, Sparkles } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function DeveloperManagementPage() {
  const { addToast } = useToast();
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryDesc, setQueryDesc] = useState('PostgreSQL connection pool timeout during bulk import');
  const [recs, setRecs] = useState([]);

  useEffect(() => {
    api
      .get('/api/users/developers')
      .then((res) => setDevelopers(res.data))
      .catch((err) => addToast(getApiError(err), 'error'))
      .finally(() => setLoading(false));
  }, []);

  const runRecommend = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/ai/recommend-developer', {
        title: queryDesc,
        description: queryDesc,
      });
      setRecs(res.data.recommendations);
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Developer Management & Workload</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Monitor developer expertise, assigned/resolved/pending bug counts, average resolution time, and AI assignment recommendations.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold">Engineering Team Performance</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Developer Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Expertise</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Resolved</th>
                <th className="px-4 py-3">Pending</th>
                <th className="px-4 py-3">Avg Resolution Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading developers...
                  </td>
                </tr>
              ) : (
                developers.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold">{d.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{d.email}</td>
                    <td className="px-4 py-3 text-xs max-w-xs">{d.expertise || 'Generalist'}</td>
                    <td className="px-4 py-3 font-mono">{d.assigned_bugs}</td>
                    <td className="px-4 py-3 font-mono text-emerald-600 font-semibold">{d.resolved_bugs}</td>
                    <td className="px-4 py-3 font-mono text-amber-600 font-semibold">{d.pending_bugs}</td>
                    <td className="px-4 py-3 text-xs">
                      {d.avg_resolution_hours !== null ? `${d.avg_resolution_hours} hrs` : 'No closed bugs yet'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Recommendation Tester */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" /> AI Developer Recommendation Engine
        </h3>
        <form onSubmit={runRecommend} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={queryDesc}
            onChange={(e) => setQueryDesc(e.target.value)}
            placeholder="Describe a bug or error stacktrace to rank best-fit developers..."
            className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            Recommend Developer
          </button>
        </form>
        {recs.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4">
            {recs.map((r, idx) => (
              <div key={r.developer_id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-blue-600">Rank #{idx + 1}</span>
                  <span className="text-sm font-bold text-emerald-600">{Math.round(r.match_score * 100)}% fit</span>
                </div>
                <p className="font-bold text-sm">{r.name}</p>
                <p className="text-xs text-slate-500">{r.expertise}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">{r.reason}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
