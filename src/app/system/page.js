'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  Database,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  RefreshCw,
  Server,
  FileCode,
  Table,
  Check
} from 'lucide-react';

export default function SystemPage() {
  const [health, setHealth] = useState(null);
  const [integrityData, setIntegrityData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningAudit, setRunningAudit] = useState(false);

  async function loadHealth() {
    try {
      setLoading(true);
      const res = await api.getSystemHealth();
      if (res.success) {
        setHealth(res.system);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleRunAudit() {
    try {
      setRunningAudit(true);
      const res = await api.runIntegrityChecks();
      if (res.success) {
        setIntegrityData(res);
      }
    } catch (err) {
      alert(err.message || 'Audit failed');
    } finally {
      setRunningAudit(false);
    }
  }

  useEffect(() => {
    loadHealth();
    handleRunAudit();
  }, []);

  const dbStatus = health?.db_status || {};
  const tables = health?.tables || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Database &amp; Data Integrity</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time MySQL 8.0 connectivity, table diagnostics, and Part 14 automated consistency audits.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadHealth}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium px-3.5 py-2 rounded-xl border border-slate-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check DB Status</span>
          </button>
          <button
            onClick={handleRunAudit}
            disabled={runningAudit}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
          >
            <Play className={`w-3.5 h-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            <span>{runningAudit ? 'Auditing Database...' : 'Run Part 14 Integrity Audit'}</span>
          </button>
        </div>
      </div>

      {/* Database Connection Status Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${dbStatus.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></div>
            <h2 className="text-base font-bold text-white">Database Engine &amp; Connectivity</h2>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${dbStatus.connected ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
            {dbStatus.connected ? 'Connected to MySQL' : 'Resilient Seed Store Active'}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-500 block">Host &amp; Port</span>
            <span className="font-mono text-white font-bold block mt-0.5">{dbStatus.config?.host}:{dbStatus.config?.port}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-500 block">Database Name</span>
            <span className="font-mono text-white font-bold block mt-0.5">{dbStatus.config?.database || 'hotel_db'}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-500 block">User Account</span>
            <span className="font-mono text-white font-bold block mt-0.5">{dbStatus.config?.user || 'root'}</span>
          </div>
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-500 block">Server Timezone</span>
            <span className="font-mono text-emerald-400 font-bold block mt-0.5">UTC (App: Asia/Karachi)</span>
          </div>
        </div>

        {!dbStatus.connected && (
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-semibold">
              <AlertTriangle className="w-4 h-4" />
              <span>Connect to Local MySQL Server:</span>
            </div>
            <p className="text-slate-400">
              MySQL 8.0 is detected on this machine. To point this system directly to your local MySQL instance:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-300 font-mono text-[11px] bg-slate-900 p-3 rounded-lg border border-slate-800">
              <li>Open <span className="text-blue-400">backend/.env</span> and set <span className="text-emerald-400">DB_PASSWORD=your_mysql_root_password</span></li>
              <li>In terminal, execute: <span className="text-amber-300">cd backend &amp;&amp; npm run db:init</span> (creates schema and seed data)</li>
              <li>Run: <span className="text-amber-300">npm run db:seed</span> to load complete demo flows</li>
            </ol>
          </div>
        )}
      </div>

      {/* Part 14 Integrity Audit Results */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm space-y-4 p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
              <h2 className="text-base font-bold text-white">Part 14: Data-Integrity Checks (0-Row Audits)</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Every constraint defined in <code className="text-blue-400">hotel_queries.sql</code> is verified in real-time.
            </p>
          </div>

          {integrityData && (
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${integrityData.allPassed ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/15 text-rose-400 border-rose-500/30'}`}>
                {integrityData.passedChecks} / {integrityData.totalChecks} Checks Passed
              </span>
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-800">
          {integrityData?.results?.map((check) => (
            <div key={check.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-blue-400 font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                    {check.id}
                  </span>
                  <span className="font-semibold text-white">{check.name}</span>
                </div>
                <p className="text-slate-400 text-[11px]">{check.description}</p>
              </div>

              <div>
                {check.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 0 Violations (Passed)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30 font-medium">
                    <XCircle className="w-3.5 h-3.5" /> {check.violationCount} Discrepancies
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 17 Tables Schema Metadata */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Table className="w-5 h-5 text-indigo-400" />
            <h2 className="text-base font-bold text-white">Relational Schema Metadata (17 Tables)</h2>
          </div>
          <span className="text-xs text-slate-500 font-mono">hotel_db schema</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-xs">
          {tables.map((tbl, i) => (
            <div key={i} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <span className="font-mono text-slate-200 font-medium">{tbl.tbl}</span>
              <span className="font-mono text-[11px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">
                ~{tbl.approx_rows} rows
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
