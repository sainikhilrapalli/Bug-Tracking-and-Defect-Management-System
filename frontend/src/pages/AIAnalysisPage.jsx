import React, { useEffect, useState } from 'react';
import { BrainCircuit, Sparkles, Play, Cpu, Info } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function AIAnalysisPage() {
  const { addToast } = useToast();
  const [title, setTitle] = useState('Database deadlock during concurrent payment checkout');
  const [description, setDescription] = useState(
    'When multiple users submit checkout simultaneously, PostgreSQL throws DeadlockDetected and API returns 500 error.'
  );
  const [errorLog, setErrorLog] = useState('psycopg.errors.DeadlockDetected: process waits for ShareLock');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  const [evalTarget, setEvalTarget] = useState('category');
  const [evalData, setEvalData] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [modelStatus, setModelStatus] = useState(null);

  useEffect(() => {
    api.get('/api/ai/model-status').then((r) => setModelStatus(r.data)).catch(() => {});
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setAnalyzing(true);
    try {
      const res = await api.post('/api/ai/analyze', {
        title,
        description,
        error_log: errorLog,
        steps_to_reproduce: '',
      });
      setResult(res.data);
      addToast('AI NLP pipeline analysis complete.', 'success');
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const runEvaluation = async () => {
    setEvaluating(true);
    try {
      const res = await api.get(`/api/ai/evaluate?target=${evalTarget}`);
      setEvalData(res.data);
    } catch (err) {
      addToast(getApiError(err), 'error');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Bug Analysis & Model Evaluation</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            NLP preprocessing, TF-IDF similarity, classification, severity/priority prediction, and transparent model benchmarking.
          </p>
        </div>
        {modelStatus && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy-800 text-white text-xs font-medium">
            <Cpu className="w-4 h-4 text-blue-400" />
            {modelStatus.active_mode}
          </span>
        )}
      </div>

      {/* Interactive Bug Analyzer */}
      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleAnalyze}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-blue-600" /> Analyze Bug Description & Error Logs
          </h3>
          <div>
            <label className="text-xs font-semibold block mb-1">Bug Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Bug Description *</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Error Log (Optional)</label>
            <textarea
              rows={2}
              value={errorLog}
              onChange={(e) => setErrorLog(e.target.value)}
              className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={analyzing}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Running NLP Pipeline...' : 'Run AI Pipeline'}
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold">Prediction Results & Confidence Scores</h3>
          {!result ? (
            <p className="text-xs text-slate-500">
              Run the AI pipeline to inspect preprocessed tokens, extracted keywords, category &
              severity confidence, duplicate matches, and developer recommendations.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>{result.model_version}</strong> — {result.mode_notice}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500 block">Category</span>
                  <strong className="text-sm">{result.predicted_category}</strong>
                  <span className="block text-blue-600 font-semibold mt-0.5">
                    {Math.round(result.category_confidence * 100)}% confidence
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500 block">Severity</span>
                  <strong className="text-sm">{result.predicted_severity}</strong>
                  <span className="block text-blue-600 font-semibold mt-0.5">
                    {Math.round(result.severity_confidence * 100)}% confidence
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500 block">Priority</span>
                  <strong className="text-sm">{result.predicted_priority}</strong>
                  <span className="block text-slate-500 mt-0.5">
                    Overall {Math.round(result.overall_confidence * 100)}%
                  </span>
                </div>
              </div>

              <div>
                <span className="font-semibold block mb-1">Important Keywords</span>
                <div className="flex flex-wrap gap-1.5">
                  {result.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200 font-medium"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-semibold block mb-1">Preprocessed NLP Tokens</span>
                <p className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                  {result.preprocessed_text}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <span className="font-semibold block mb-1.5">Similar Historical Bugs</span>
                  {result.similar_bugs.map((s) => (
                    <div key={s.bug_id} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 mb-1.5 flex justify-between gap-2">
                      <span className="truncate">
                        <strong>{s.bug_code}</strong> {s.title}
                      </span>
                      <span className="font-bold text-blue-600">{s.similarity_percent}%</span>
                    </div>
                  ))}
                </div>
                <div>
                  <span className="font-semibold block mb-1.5">Recommended Developers</span>
                  {result.recommended_developers.map((d) => (
                    <div key={d.developer_id} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 mb-1.5">
                      <div className="flex justify-between">
                        <strong>{d.name}</strong>
                        <span className="font-bold text-emerald-600">{Math.round(d.match_score * 100)}%</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{d.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Model Evaluation Benchmark */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">Live Model Evaluation (Accuracy, Precision, Recall, F1, Confusion Matrix)</h3>
            <p className="text-xs text-slate-500">
              Evaluates real models on your current PostgreSQL labeled records (Bi-LSTM + Attention, CNN, LSTM, GRU activate automatically when PyTorch is installed).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={evalTarget}
              onChange={(e) => setEvalTarget(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="category">Target: Bug Category</option>
              <option value="severity">Target: Bug Severity</option>
            </select>
            <button
              onClick={runEvaluation}
              disabled={evaluating}
              className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              {evaluating ? 'Evaluating...' : 'Run Evaluation'}
            </button>
          </div>
        </div>

        {evalData && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs">
              {evalData.notice || evalData.message}
            </div>
            {evalData.models?.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Model</th>
                      <th className="px-4 py-2.5">Architecture</th>
                      <th className="px-4 py-2.5">Accuracy</th>
                      <th className="px-4 py-2.5">Precision</th>
                      <th className="px-4 py-2.5">Recall</th>
                      <th className="px-4 py-2.5">F1-Score</th>
                      <th className="px-4 py-2.5">Split (Train / Test)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {evalData.models.map((m) => (
                      <tr key={m.model_name}>
                        <td className="px-4 py-2.5 font-semibold">{m.model_name}</td>
                        <td className="px-4 py-2.5">{m.architecture}</td>
                        <td className="px-4 py-2.5 font-mono">{(m.accuracy * 100).toFixed(1)}%</td>
                        <td className="px-4 py-2.5 font-mono">{(m.precision * 100).toFixed(1)}%</td>
                        <td className="px-4 py-2.5 font-mono">{(m.recall * 100).toFixed(1)}%</td>
                        <td className="px-4 py-2.5 font-mono">{(m.f1_score * 100).toFixed(1)}%</td>
                        <td className="px-4 py-2.5">
                          {m.train_samples} / {m.test_samples}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
