'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { useDialog } from '../../components/DialogProvider';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  RefreshCw,
  Table
} from 'lucide-react';

export default function SystemPage() {
  const { showToast } = useDialog();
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
      showToast({ message: err.message || 'Audit failed', tone: 'error' });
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
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            System Diagnostics
          </span>
          <h1 className="text-3xl text-[#14213D]">Database &amp; Data Integrity</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Real-time MySQL 8.0 connectivity, table diagnostics, and Part 14 automated consistency audits.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadHealth}
            className="btn-secondary flex items-center gap-2 text-xs font-semibold px-4 py-2.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Check DB Status</span>
          </button>
          <button
            onClick={handleRunAudit}
            disabled={runningAudit}
            className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
          >
            <Play className={`w-3.5 h-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            <span>{runningAudit ? 'Auditing Database...' : 'Run Part 14 Integrity Audit'}</span>
          </button>
        </div>
      </div>

      {/* Database Connection Status Card */}
      <div className="card p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${dbStatus.connected ? 'bg-[#3F5E4D]' : 'bg-[#9A6B2F]'}`}></div>
            <h2 className="text-xl text-[#14213D]">Database Engine &amp; Connectivity</h2>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono font-semibold ${
              dbStatus.connected
                ? 'bg-[#3F5E4D]/20 text-[#3F5E4D]'
                : 'bg-[#9A6B2F]/25 text-[#9A6B2F]'
            }`}
          >
            {dbStatus.connected ? 'Connected to MySQL' : 'Resilient Seed Store Active'}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="surface-subtle p-3.5">
            <span className="text-[#5C574F] block">Host &amp; Port</span>
            <span className="font-mono text-[#14213D] font-bold block mt-0.5">
              {dbStatus.config?.host}:{dbStatus.config?.port}
            </span>
          </div>
          <div className="surface-subtle p-3.5">
            <span className="text-[#5C574F] block">Database Name</span>
            <span className="font-mono text-[#14213D] font-bold block mt-0.5">
              {dbStatus.config?.database || 'hotel_db'}
            </span>
          </div>
          <div className="surface-subtle p-3.5">
            <span className="text-[#5C574F] block">User Account</span>
            <span className="font-mono text-[#14213D] font-bold block mt-0.5">
              {dbStatus.config?.user || 'root'}
            </span>
          </div>
          <div className="surface-subtle p-3.5">
            <span className="text-[#5C574F] block">Server Timezone</span>
            <span className="font-mono text-[#3F5E4D] font-bold block mt-0.5">
              UTC (App: Asia/Karachi)
            </span>
          </div>
        </div>

        {!dbStatus.connected && (
          <div className="surface-subtle p-4 text-xs text-[#202322] space-y-2">
            <div className="flex items-center gap-2 text-[#9A6B2F] font-semibold">
              <AlertTriangle className="w-4 h-4" />
              <span>Connect to Local MySQL Server:</span>
            </div>
            <p className="text-[#5C574F]">
              MySQL 8.0 is detected on this machine. To point this system directly to your local MySQL instance:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[#14213D] font-mono text-[11px] bg-[#F7F4EE] p-3.5 rounded-[10px]">
              <li>Open <span className="text-[#8C3B2B] font-semibold">backend/.env</span> and set <span className="text-[#3F5E4D] font-semibold">DB_PASSWORD=your_mysql_root_password</span></li>
              <li>In terminal, execute: <span className="text-[#9A6B2F]">cd backend &amp;&amp; npm run db:init</span> (creates schema and seed data)</li>
              <li>Run: <span className="text-[#9A6B2F]">npm run db:seed</span> to load complete demo flows</li>
            </ol>
          </div>
        )}
      </div>

      {/* Part 14 Integrity Audit Results */}
      <div className="card space-y-4 p-6">
        <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#8C3B2B]" />
              <h2 className="text-xl text-[#14213D]">Part 14: Data-Integrity Checks (0-Row Audits)</h2>
            </div>
            <p className="text-xs text-[#5C574F] mt-1">
              Every constraint defined in <code className="font-mono text-[#14213D] bg-[#EFEAE0] px-1.5 py-0.5 rounded">hotel_queries.sql</code> is verified in real-time.
            </p>
          </div>

          {integrityData && (
            <div className="flex items-center gap-2">
              <span
                className={`px-3.5 py-1 rounded-full text-xs font-mono font-bold ${
                  integrityData.allPassed
                    ? 'bg-[#3F5E4D]/20 text-[#3F5E4D]'
                    : 'bg-[#8C3B2B]/20 text-[#8C3B2B]'
                }`}
              >
                {integrityData.passedChecks} / {integrityData.totalChecks} Checks Passed
              </span>
            </div>
          )}
        </div>

        <div className="divide-y divide-[#14213D]/10">
          {integrityData?.results?.map((check) => (
            <div key={check.id} className="py-4 flex items-center justify-between gap-4 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[#14213D] font-bold bg-[#EEECE6] px-2.5 py-0.5 rounded-full">
                    {check.id}
                  </span>
                  <span className="font-semibold text-[#14213D]">{check.name}</span>
                </div>
                <p className="text-[#5C574F] text-[11px]">{check.description}</p>
              </div>

              <div>
                {check.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3F5E4D]/20 text-[#3F5E4D] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> 0 Violations (Passed)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8C3B2B]/20 text-[#8C3B2B] font-semibold">
                    <XCircle className="w-3.5 h-3.5" /> {check.violationCount} Discrepancies
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 17 Tables Schema Metadata */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
          <div className="flex items-center gap-2">
            <Table className="w-5 h-5 text-[#14213D]" />
            <h2 className="text-xl text-[#14213D]">Relational Schema Metadata (17 Tables)</h2>
          </div>
          <span className="text-xs text-[#5C574F] font-mono">hotel_db schema</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 text-xs">
          {tables.map((tbl, i) => (
            <div key={i} className="p-3.5 surface-subtle flex items-center justify-between">
              <span className="font-mono text-[#14213D] font-medium">{tbl.tbl}</span>
              <span className="font-mono text-[11px] text-[#14213D] bg-[#C9C5BC]/28 px-2.5 py-0.5 rounded-full font-semibold">
                ~{tbl.approx_rows} rows
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
