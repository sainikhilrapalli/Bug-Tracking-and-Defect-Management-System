import React, { useEffect, useState } from 'react';
import { Sparkles, AlertTriangle, Upload, CheckCircle2, UserCheck } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const CATEGORIES = [
  'Authentication & Security',
  'UI/UX',
  'Database',
  'API & Backend',
  'Performance',
  'Integration',
  'Functional',
];

export default function BugReportingPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [screenshot, setScreenshot] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    project_id: '',
    category: 'Functional',
    severity: 'Medium',
    priority: 'Medium',
    operating_system: 'Windows 11',
    browser: 'Chrome 131',
    steps_to_reproduce: '',
    expected_result: '',
    actual_result: '',
    error_log: '',
    reporter_name: user?.name || '',
  });

  useEffect(() => {
    api
      .get('/api/projects')
      .then((res) => {
        setProjects(res.data);
        if (res.data.length > 0) {
          setForm((prev) => ({ ...prev, project_id: String(res.data[0].id) }));
        }
      })
      .catch((err) => addToast(getApiError(err), 'error'));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.project_id) {
      addToast('Please select a project.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/api/bugs', {
        ...form,
        project_id: Number(form.project_id),
      });
      const createdBug = res.data.bug;

      if (screenshot) {
        const fd = new FormData();
        fd.append('file', screenshot);
        await api.post(`/api/bugs/${createdBug.id}/screenshot`, fd);
      }

      setSubmissionResult(res.data);
      addToast(`Bug ${createdBug.bug_code} submitted & analyzed by AI.`, 'success');
      setForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        steps_to_reproduce: '',
        expected_result: '',
        actual_result: '',
        error_log: '',
      }));
      setScreenshot(null);
    } catch (err) {
      addToast(getApiError(err, 'Failed to submit bug report.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const applyRecommendedDeveloper = async (devId) => {
    if (!submissionResult?.bug?.id) return;
    try {
      await api.patch(`/api/bugs/${submissionResult.bug.id}/assign`, {
        assigned_developer_id: devId,
        reason: 'Assigned from AI developer recommendation after bug submission.',
      });
      addToast('Recommended developer assigned in database.', 'success');
    } catch (err) {
      addToast(getApiError(err), 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Automated Bug Reporting</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Submit a structured bug report to PostgreSQL and trigger real-time NLP classification, duplicate detection, and developer recommendation.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">Bug Title *</label>
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., JWT token refresh fails with 401 unauthorized"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">Bug Description *</label>
              <textarea
                required
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what happened, affected module, and user impact..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Project Name *</label>
              <select
                required
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Bug Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Severity (User Confirmed)</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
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
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Operating System</label>
              <input
                type="text"
                value={form.operating_system}
                onChange={(e) => setForm({ ...form, operating_system: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Browser</label>
              <input
                type="text"
                value={form.browser}
                onChange={(e) => setForm({ ...form, browser: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">Steps to Reproduce</label>
              <textarea
                rows={3}
                value={form.steps_to_reproduce}
                onChange={(e) => setForm({ ...form, steps_to_reproduce: e.target.value })}
                placeholder="1. Open page...&#10;2. Click..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Expected Result</label>
              <textarea
                rows={2}
                value={form.expected_result}
                onChange={(e) => setForm({ ...form, expected_result: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Actual Result</label>
              <textarea
                rows={2}
                value={form.actual_result}
                onChange={(e) => setForm({ ...form, actual_result: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">Error Logs / Stack Trace</label>
              <textarea
                rows={2}
                value={form.error_log}
                onChange={(e) => setForm({ ...form, error_log: e.target.value })}
                placeholder="Paste exception stacktrace or HTTP error payload..."
                className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Reporter Name</label>
              <input
                type="text"
                value={form.reporter_name}
                onChange={(e) => setForm({ ...form, reporter_name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Screenshot Upload</label>
              <label className="flex items-center gap-2 px-3 py-2 text-sm rounded-xl border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:border-blue-500">
                <Upload className="w-4 h-4 text-blue-600" />
                <span className="truncate text-xs">
                  {screenshot ? screenshot.name : 'Choose PNG, JPG, GIF, WEBP...'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md transition disabled:opacity-60"
          >
            {submitting ? 'Saving & Running AI Pipeline...' : 'Submit Bug Report & Run AI Analysis'}
          </button>
        </form>

        {/* Post-submission AI Analysis Results */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold">AI Triage & Duplicate Results</h3>
          </div>

          {!submissionResult ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Submit the bug form to persist the report in the database, generate a unique Bug ID,
              extract NLP keywords, scan for duplicate bugs via TF-IDF + Cosine Similarity, and
              receive developer recommendations.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  Saved as <strong>{submissionResult.bug.bug_code}</strong>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                <strong>Model Mode:</strong> {submissionResult.analysis.model_version}
                <p className="mt-1 opacity-90">{submissionResult.analysis.mode_notice}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500 block">AI Category</span>
                  <strong>{submissionResult.analysis.predicted_category}</strong>
                  <span className="block text-[11px] text-blue-600">
                    {Math.round(submissionResult.analysis.category_confidence * 100)}% conf.
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500 block">AI Severity / Priority</span>
                  <strong>
                    {submissionResult.analysis.predicted_severity} / {submissionResult.analysis.predicted_priority}
                  </strong>
                  <span className="block text-[11px] text-blue-600">
                    {Math.round(submissionResult.analysis.severity_confidence * 100)}% conf.
                  </span>
                </div>
              </div>

              <div>
                <span className="font-semibold block mb-1.5">Extracted Keywords</span>
                <div className="flex flex-wrap gap-1.5">
                  {submissionResult.analysis.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-semibold flex items-center gap-1 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  Duplicate Warnings ({submissionResult.analysis.similar_bugs.length})
                </span>
                {submissionResult.analysis.similar_bugs.length === 0 ? (
                  <p className="text-slate-500">No similar existing bugs detected.</p>
                ) : (
                  <div className="space-y-1.5">
                    {submissionResult.analysis.similar_bugs.map((sim) => (
                      <div
                        key={sim.bug_id}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-between gap-2"
                      >
                        <div className="truncate">
                          <strong className="text-blue-700 dark:text-blue-400">{sim.bug_code}</strong>{' '}
                          {sim.title}
                        </div>
                        <span className="font-bold text-amber-600 shrink-0">
                          {sim.similarity_percent}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <span className="font-semibold flex items-center gap-1 mb-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                  Recommended Developers
                </span>
                <div className="space-y-1.5">
                  {submissionResult.analysis.recommended_developers.map((dev) => (
                    <div
                      key={dev.developer_id}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate">{dev.name}</strong>
                        <span className="text-[11px] text-slate-500 block truncate">{dev.reason}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyRecommendedDeveloper(dev.developer_id)}
                        className="px-2.5 py-1 rounded-lg bg-navy-800 text-white text-[11px] font-semibold shrink-0 hover:bg-blue-700"
                      >
                        Assign ({Math.round(dev.match_score * 100)}%)
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
