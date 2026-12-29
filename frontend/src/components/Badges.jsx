import React from 'react';

const SEVERITY_MAP = {
  Critical: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-800',
  High: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-200 dark:border-orange-800',
  Medium: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800',
  Low: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const STATUS_MAP = {
  New: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  Open: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  Assigned: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
  'In Progress': 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  Fixed: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200',
  'Pending Retest': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  Verified: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  Closed: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
  Reopened: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
  Duplicate: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200',
  Rejected: 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  Deferred: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

export function SeverityBadge({ severity }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        SEVERITY_MAP[severity] || SEVERITY_MAP.Medium
      }`}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
        STATUS_MAP[status] || STATUS_MAP.New
      }`}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls =
    priority === 'Urgent'
      ? 'text-red-600 dark:text-red-400 font-bold'
      : priority === 'High'
      ? 'text-orange-600 dark:text-orange-400 font-semibold'
      : 'text-slate-600 dark:text-slate-300';
  return <span className={`text-xs ${cls}`}>{priority}</span>;
}
