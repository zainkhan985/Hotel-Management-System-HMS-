'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import Modal from '../../components/Modal';
import {
  ShieldCheck,
  PlusCircle,
  Users,
  CheckCircle2,
  XCircle,
  Lock,
  Phone,
  Mail,
  Calendar
} from 'lucide-react';

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [headcount, setHeadcount] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add staff modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      const [stRes, hcRes, rRes] = await Promise.all([
        api.getStaff(),
        api.getStaffHeadcount(),
        api.getRoles()
      ]);

      if (stRes.success) setStaff(stRes.data);
      if (hcRes.success) setHeadcount(hcRes.data);
      if (rRes.success) {
        setRoles(rRes.data);
        if (rRes.data.length > 0 && !newRoleId) setNewRoleId(rRes.data[0].role_id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleToggleStatus(staffId, currentStatus) {
    const nextStatus = !currentStatus;
    const action = nextStatus ? 'activate' : 'deactivate';
    if (!confirm(`Are you sure you want to ${action} this staff member account?`)) return;

    try {
      await api.toggleStaffStatus(staffId, nextStatus);
      loadData();
    } catch (err) {
      alert(err.message || 'Status update failed');
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    try {
      await api.createStaff({
        first_name: newFirstName,
        last_name: newLastName,
        username: newUsername,
        password: newPassword,
        role_id: Number(newRoleId),
        email: newEmail,
        phone: newPhone
      });
      alert('Staff member registered successfully!');
      setShowAddModal(false);
      setNewFirstName('');
      setNewLastName('');
      setNewUsername('');
      setNewPassword('');
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to create staff');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Staff &amp; Access Control</h1>
          <p className="text-sm text-slate-400 mt-1">
            Role-based access permissions, team accounts, and active status governance.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Staff Member</span>
        </button>
      </div>

      {/* Headcount by Role Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {headcount.map((hc, i) => (
          <div key={i} className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl">
            <span className="text-slate-400 text-xs block font-medium">{hc.role_name}</span>
            <span className="text-xl font-bold text-white block mt-1">{hc.active_staff || 0}</span>
            <span className="text-[10px] text-slate-500 block">Active Account(s)</span>
          </div>
        ))}
      </div>

      {/* Staff Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Staff Name</th>
                <th className="py-3.5 px-4">Username</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Hire Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    Loading staff members...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    No staff accounts found.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s.staff_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-semibold text-white">
                      {s.full_name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-blue-400">
                      @{s.username}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {s.role_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div>{s.phone || 'No phone'}</div>
                      <div className="text-[11px] text-slate-500">{s.email || 'No email'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">
                      {s.hire_date || 'N/A'}
                    </td>
                    <td className="py-3.5 px-4">
                      {s.is_active ? (
                        <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      ) : (
                        <span className="text-rose-400 font-medium inline-flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" /> Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(s.staff_id, s.is_active)}
                        className={`text-xs px-3 py-1 rounded-lg border font-medium transition ${
                          s.is_active
                            ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        }`}
                      >
                        {s.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD STAFF MODAL */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Staff Member"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddStaff} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">First Name *</label>
              <input
                type="text"
                required
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={newLastName}
                onChange={(e) => setNewLastName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Username *</label>
              <input
                type="text"
                required
                placeholder="e.g. recep2"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Password *</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-slate-400 block mb-1">System Role *</label>
            <select
              value={newRoleId}
              onChange={(e) => setNewRoleId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {roles.map((r) => (
                <option key={r.role_id} value={r.role_id}>
                  {r.role_name} ({r.description})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Phone</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0300-xxxxxxx"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@hotel.pk"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-xl transition"
            >
              Create Staff Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
