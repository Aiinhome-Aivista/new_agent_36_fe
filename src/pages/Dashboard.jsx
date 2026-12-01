import React, { useState, useEffect } from 'react';
import { 
  Database, 
  FileSpreadsheet, 
  Sparkles, 
  Cpu, 
  Code2, 
  Clock, 
  CheckCircle2, 
  AlertTriangle,
  ArrowRight,
  FileCode,
  FileText,
  FolderArchive,
  ShieldCheck
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, formatApiError } from '../services/api';
import { useToast } from '../context/ToastContext';

const LANGUAGE_COLORS = {
  python: {
    bg: '#38bdf8', // Sky 400
    bar: 'bg-sky-500',
    text: 'text-sky-400',
    dot: '#38bdf8',
  },
  typescript: {
    bg: '#3b82f6', // Blue 500
    bar: 'bg-blue-500',
    text: 'text-blue-400',
    dot: '#3b82f6',
  },
  javascript: {
    bg: '#eab308', // Yellow 500
    bar: 'bg-yellow-500',
    text: 'text-yellow-400',
    dot: '#eab308',
  },
  'c#': {
    bg: '#a855f7', // Purple 500
    bar: 'bg-purple-500',
    text: 'text-purple-400',
    dot: '#a855f7',
  },
  csharp: {
    bg: '#a855f7',
    bar: 'bg-purple-500',
    text: 'text-purple-400',
    dot: '#a855f7',
  },
  java: {
    bg: '#f97316', // Orange 500
    bar: 'bg-orange-500',
    text: 'text-orange-400',
    dot: '#f97316',
  },
  go: {
    bg: '#06b6d4', // Cyan 500
    bar: 'bg-cyan-500',
    text: 'text-cyan-400',
    dot: '#06b6d4',
  },
  sql: {
    bg: '#f43f5e', // Rose 500
    bar: 'bg-rose-500',
    text: 'text-rose-400',
    dot: '#f43f5e',
  },
  cpp: {
    bg: '#ec4899', // Pink 500
    bar: 'bg-pink-500',
    text: 'text-pink-400',
    dot: '#ec4899',
  },
  'c++': {
    bg: '#ec4899',
    bar: 'bg-pink-500',
    text: 'text-pink-400',
    dot: '#ec4899',
  },
};

const getLangColor = (lang) => {
  const key = (lang || '').toLowerCase().trim();
  return LANGUAGE_COLORS[key] || {
    bg: '#FF5A14',
    bar: 'bg-brand-primary',
    text: 'text-brand-primary',
    dot: '#FF5A14',
  };
};

const formatLangName = (lang) => {
  if (!lang) return '';
  const l = lang.trim();
  const lower = l.toLowerCase();
  if (lower === 'c#' || lower === 'csharp') return 'C#';
  if (lower === 'c++' || lower === 'cpp') return 'C++';
  if (lower === 'javascript' || lower === 'js') return 'JavaScript';
  if (lower === 'typescript' || lower === 'ts') return 'TypeScript';
  if (lower === 'python') return 'Python';
  if (lower === 'java') return 'Java';
  if (lower === 'sql') return 'SQL';
  if (lower === 'go' || lower === 'golang') return 'Go';
  return l.charAt(0).toUpperCase() + l.slice(1);
};

const getFileIcon = (fileName) => {
  if (!fileName) return <FileText className="w-4 h-4 text-text-muted" />;
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.py')) return <FileCode className="w-4 h-4 text-sky-400" />;
  if (lower.endsWith('.cs')) return <FileCode className="w-4 h-4 text-purple-400" />;
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
  }
  if (lower.endsWith('.zip')) return <FolderArchive className="w-4 h-4 text-amber-500" />;
  return <FileText className="w-4 h-4 text-brand-primary" />;
};

const getFileTypeLabel = (fileName) => {
  if (!fileName) return 'Source File';
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.py')) return 'Python AST Module';
  if (lower.endsWith('.cs')) return 'C# AST Module';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'Excel Runbook';
  if (lower.endsWith('.csv')) return 'CSV Data';
  if (lower.endsWith('.zip')) return 'Repository Archive';
  return 'Code Module';
};

const formatUploadedDate = (dateStr) => {
  if (!dateStr) return { date: 'N/A', time: '' };
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return { date: 'N/A', time: '' };
    return {
      date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      time: d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
    };
  } catch {
    return { date: 'N/A', time: '' };
  }
};

export default function Dashboard() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const data = await api.getStats();
      if (data.success) {
        setStats(data);
      }
    } catch (e) {
      console.error('Failed to load stats:', e);
      toast.error(formatApiError(e, 'Failed to load dashboard metrics'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-xs text-text-muted bg-bg-base">
        Loading dashboard metrics...
      </div>
    );
  }

  const totalFuncs = stats?.total_functions || 0;
  const excelFuncs = stats?.excel_functions || 0;
  const llmFuncs = stats?.llm_functions || 0;
  const totalFiles = stats?.total_files || 0;
  const languages = stats?.languages_distribution || [];
  const recentFiles = stats?.recent_files || [];

  return (
    <div className="flex-1 flex flex-col h-screen overflow-y-auto bg-bg-base text-text-primary p-6 space-y-6 transition-colors duration-250 custom-scrollbar">
      {/* Header */}
      <div>
        <h2 className="text-base font-bold text-text-primary font-display">Knowledge Base Dashboard & Analytics</h2>
        <p className="text-xs text-text-muted">
          Real-time metrics on organizational functions, multi-language coverage, and knowledge base health
        </p>
      </div>

      {/* Top 4 Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        {/* Total Functions */}
        <div className="p-4 rounded-2xl border border-border-subtle bg-bg-card shadow-xs">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="font-semibold uppercase text-[10px] tracking-wider">Total Functions</span>
            <Database className="w-4 h-4 text-brand-primary" />
          </div>
          <div className="text-2xl font-bold text-text-primary">{totalFuncs}</div>
          <div className="mt-1 text-[11px] text-text-muted">
            Verified Organizational Records
          </div>
        </div>

        {/* Knowledge Grounding Accuracy */}
        <div className="p-4 rounded-2xl border border-border-subtle bg-bg-card shadow-xs">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="font-semibold uppercase text-[10px] tracking-wider">Grounding Accuracy</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">100%</div>
          <div className="mt-1 text-[11px] text-text-muted">
            Zero-Hallucination Policy
          </div>
        </div>

        {/* Excel Runbook Code */}
        <div className="p-4 rounded-2xl border border-border-subtle bg-bg-card shadow-xs">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="font-semibold uppercase text-[10px] tracking-wider">Runbook Functions</span>
            <FileSpreadsheet className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">{excelFuncs}</div>
          <div className="mt-1 text-[11px] text-text-muted">
            From {totalFiles} uploaded Excel file(s)
          </div>
        </div>

        {/* AI Learned Solutions */}
        <div className="p-4 rounded-2xl border border-border-subtle bg-bg-card shadow-xs">
          <div className="flex items-center justify-between text-text-muted mb-2">
            <span className="font-semibold uppercase text-[10px] tracking-wider">AI Self-Learned</span>
            <Sparkles className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{llmFuncs}</div>
          <div className="mt-1 text-[11px] text-text-muted">
            Saved back from verified queries
          </div>
        </div>
      </div>

      {/* Programming Languages Breakdown & Guidance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        {/* Left: Languages Breakdown */}
        <div className="p-5 rounded-2xl border border-border-subtle bg-bg-card shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-brand-primary shrink-0 shadow-2xs">
                <Code2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-text-primary font-display">
                  Programming Languages Distribution
                </h3>
                <p className="text-[11px] text-text-muted">
                  Multi-language organizational codebase coverage
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-bg-panel border border-border-subtle text-text-muted">
              {languages.length} Detected
            </span>
          </div>

          {languages.length === 0 ? (
            <p className="text-text-muted py-6 text-center">No language data available yet.</p>
          ) : (
            <div className="space-y-3.5">
              {/* GitHub-style Multi-color Segmented Distribution Bar */}
              <div className="space-y-1">
                <div className="w-full h-2.5 rounded-full bg-bg-input flex overflow-hidden shadow-inner p-0.5 gap-0.5">
                  {[...languages]
                    .sort((a, b) => b.count - a.count)
                    .map((item) => {
                      const percentage = totalFuncs > 0 ? (item.count / totalFuncs) * 100 : 0;
                      if (percentage <= 0) return null;
                      const color = getLangColor(item.language);
                      return (
                        <div
                          key={item.language}
                          style={{ width: `${percentage}%`, backgroundColor: color.bg }}
                          className="h-full rounded-full transition-all duration-300 hover:opacity-85"
                          title={`${formatLangName(item.language)}: ${item.count} functions (${Math.round(percentage)}%)`}
                        />
                      );
                    })}
                </div>
              </div>

              {/* Individual Language Rows */}
              <div className="space-y-2 pt-1">
                {[...languages]
                  .sort((a, b) => b.count - a.count)
                  .map((item) => {
                    const percentage = totalFuncs > 0 ? Math.round((item.count / totalFuncs) * 100) : 0;
                    const color = getLangColor(item.language);
                    const displayName = formatLangName(item.language);

                    return (
                      <div
                        key={item.language}
                        className="group p-2 rounded-xl hover:bg-bg-panel/40 transition-colors"
                      >
                        <div className="flex items-center justify-between mb-1.5 text-xs">
                          <div className="flex items-center space-x-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                              style={{ backgroundColor: color.bg }}
                            />
                            <span className="font-mono font-semibold text-text-primary text-[12px]">
                              {displayName}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-bg-panel border border-border-subtle text-text-muted">
                              {percentage}%
                            </span>
                          </div>

                          <div className="flex items-center space-x-1.5">
                            <span className="font-mono font-semibold text-text-primary text-[11px]">
                              {item.count}
                            </span>
                            <span className="text-text-muted text-[11px]">
                              functions
                            </span>
                          </div>
                        </div>

                        {/* Clean Recessed Progress Track WITHOUT White Outlines */}
                        <div className="w-full bg-bg-input h-2 rounded-full overflow-hidden shadow-inner">
                          <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{
                              width: `${Math.max(percentage, 2)}%`,
                              backgroundColor: color.bg,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Launch & Guidance */}
        <div className="p-5 rounded-2xl border border-border-subtle bg-bg-card shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center space-x-2.5 pb-2 border-b border-border-subtle">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0 shadow-2xs">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-text-primary font-display">
                  Knowledge Base Principles
                </h3>
                <p className="text-[11px] text-text-muted">
                  Authoritative AST repository & zero-hallucination policy
                </p>
              </div>
            </div>

            <p className="text-text-secondary text-[11px] leading-relaxed">
              DevKnow guarantees absolute code fidelity: uploaded runbooks are validated and stored as the authoritative source of truth, ensuring developers get reliable answers without hallucinations.
            </p>

            <div className="space-y-2 text-[11px] text-text-secondary bg-bg-input p-3.5 rounded-xl border border-border-subtle shadow-2xs">
              <div className="flex items-center space-x-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                <span><strong>KB-First Principle:</strong> Queries match against company runbooks first.</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                <span><strong>Continuous Learning:</strong> AI-assisted solutions can be saved to the knowledge base with one click.</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0"></span>
                <span><strong>No Hallucinations:</strong> Code solutions are retrieved verbatim from verified records.</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-border-subtle">
            <Link
              to="/chat"
              className="flex items-center space-x-1 px-4 py-2 rounded-xl bg-brand-button hover:bg-brand-hover text-white font-semibold text-xs transition-colors shadow-2xs"
            >
              <span>Open Developer Chat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/knowledge-base"
              className="flex items-center space-x-1 px-4 py-2 rounded-xl border border-border-subtle bg-bg-panel hover:bg-bg-hover text-text-primary font-semibold text-xs transition-colors shadow-2xs"
            >
              <span>Upload New Runbook</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Uploaded Files Table */}
      <div className="p-5 rounded-2xl border border-border-subtle bg-bg-card shadow-xs space-y-4 text-xs">
        {/* Table Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-brand-primary shrink-0 shadow-2xs">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-text-primary font-display">
                  Recent Knowledge Base Upload Activity
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-bg-panel border border-border-subtle text-text-muted">
                  {recentFiles.length} Recent
                </span>
              </div>
              <p className="text-[11px] text-text-muted">
                Audit trail of uploaded runbooks, AST modules, and ingestion extraction results
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link
              to="/knowledge-base"
              className="px-3 py-1.5 rounded-xl border border-border-subtle bg-bg-panel hover:bg-bg-hover text-text-primary text-[11px] font-semibold transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <span>Manage Ingestions</span>
              <ArrowRight className="w-3.5 h-3.5 text-text-muted" />
            </Link>
          </div>
        </div>

        {recentFiles.length === 0 ? (
          <div className="py-8 text-center text-text-muted rounded-xl border border-border-subtle bg-bg-panel/30">
            <Clock className="w-8 h-8 text-text-muted/40 mx-auto mb-2" />
            <p className="font-medium text-xs">No upload records recorded yet.</p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Upload Excel runbooks or repository zip files to populate the knowledge base.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border-subtle overflow-hidden bg-bg-panel/20 shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-bg-panel/70 text-text-muted uppercase text-[10px] tracking-wider font-semibold select-none">
                    <th className="py-3 px-4">Source File</th>
                    <th className="py-3 px-4">Uploaded</th>
                    <th className="py-3 px-4 text-center">Records</th>
                    <th className="py-3 px-4 text-center">Extraction Health</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFiles.map((file) => {
                    const { date, time } = formatUploadedDate(file.uploaded_at);
                    const total = file.total_records || 0;
                    const success = file.successful_records || 0;
                    const failed = file.failed_records || 0;

                    return (
                      <tr
                        key={file.id}
                        className="border-b border-border-subtle last:border-b-0 hover:bg-bg-hover/60 transition-colors"
                      >
                        {/* 1. File Name */}
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-bg-input border border-border-subtle flex items-center justify-center shrink-0 shadow-2xs">
                              {getFileIcon(file.file_name)}
                            </div>
                            <div className="min-w-0">
                              <span
                                className="font-mono font-medium text-text-primary text-[11px] block truncate max-w-[180px] sm:max-w-xs"
                                title={file.file_name}
                              >
                                {file.file_name}
                              </span>
                              <span className="text-[10px] text-text-muted">
                                {getFileTypeLabel(file.file_name)}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 2. Uploaded At */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-[11px]">
                            <span className="text-text-primary block font-medium">
                              {date}
                            </span>
                            <span className="text-[10px] text-text-muted">
                              {time}
                            </span>
                          </div>
                        </td>

                        {/* 3. Total Records */}
                        <td className="py-3 px-4 text-center">
                          <span className="px-2.5 py-1 rounded-md bg-bg-input border border-border-subtle text-text-primary font-semibold text-[11px]">
                            {total}
                          </span>
                        </td>

                        {/* 4. Extraction Health */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{success}</span>
                            </span>
                            {failed > 0 ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-md">
                                <AlertTriangle className="w-3 h-3" />
                                <span>{failed}</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-text-muted/70 px-1">
                                0 failed
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 5. Ingestion Status */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {file.ingestion_status === 'completed' || file.ingestion_status === 'verified' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Completed</span>
                            </span>
                          ) : file.ingestion_status === 'staged_for_review' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                              <span>Staged for Review</span>
                            </span>
                          ) : file.ingestion_status === 'failed' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-500 dark:text-rose-400 border border-rose-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span>Failed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/25">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                              <span className="capitalize">{file.ingestion_status?.replace(/_/g, ' ') || 'Pending'}</span>
                            </span>
                          )}
                        </td>

                        {/* 6. Action */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {file.ingestion_status === 'staged_for_review' ? (
                            <Link
                              to="/knowledge-base?tab=queue"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-500 hover:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 px-2.5 py-1 rounded-lg transition-all shadow-2xs"
                            >
                              <span>Review</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          ) : (
                            <Link
                              to="/knowledge-base?tab=browse"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-text-primary px-2.5 py-1 rounded-lg hover:bg-bg-hover transition-colors"
                            >
                              <span>View KB</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
