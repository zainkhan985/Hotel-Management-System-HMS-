'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  sanitizeAlphaInput,
  handleAlphaKeyDown,
  sanitizeDigitsInput,
  handleDigitKeyDown,
  validateAlphaOnly,
  validatePhone,
  validateEmail,
} from '../../lib/validators';
import { adminResetStaffPassword } from '../actions/invites';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import {
  PlusCircle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Trash2,
} from 'lucide-react';

export default function StaffPage() {
  const { showToast, showAlert, showConfirm } = useDialog();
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
  const [addError, setAddError] = useState('');

  // Created credentials handoff banner
  const [createdCreds, setCreatedCreds] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Admin reset password modal state
  const [resetTarget, setResetTarget] = useState(null);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);

  async function loadData() {
    try {
      setLoading(true);
      const [stRes, hcRes, rRes] = await Promise.all([
        api.getStaff(),
        api.getStaffHeadcount(),
        api.getRoles(),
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
    const confirmed = await showConfirm({
      title: nextStatus ? 'Activate Staff Account' : 'Deactivate Staff Account',
      message: `Are you sure you want to ${action} this staff member account?`,
      confirmLabel: nextStatus ? 'Activate' : 'Deactivate',
      danger: !nextStatus,
    });
    if (!confirmed) return;

    try {
      await api.toggleStaffStatus(staffId, nextStatus);
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Status update failed', tone: 'error' });
    }
  }

  async function handleDeleteStaff(staffMember) {
    if (!staffMember?.can_delete) {
      showToast({
        message: 'This staff member has historical operational records and cannot be permanently deleted. Deactivate the account instead.',
        tone: 'warning',
      });
      return;
    }
    const confirmed = await showConfirm({
      title: 'Delete Staff Account',
      message: `Permanently delete unreferenced staff account "${staffMember.full_name}" (@${staffMember.username})? This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      danger: true,
    });
    if (!confirmed) return;

    try {
      await api.deleteStaff(staffMember.staff_id);
      showToast({
        message: `Staff account "${staffMember.full_name}" permanently deleted.`,
        tone: 'success',
      });
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Delete failed', tone: 'error' });
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    setAddError('');

    const fnErr = validateAlphaOnly(newFirstName, { required: true, minLength: 2, maxLength: 50 });
    if (fnErr) { setAddError(fnErr); return; }
    const lnErr = validateAlphaOnly(newLastName, { required: true, minLength: 2, maxLength: 50 });
    if (lnErr) { setAddError(lnErr); return; }
    const phoneErr = validatePhone(newPhone, { required: true });
    if (phoneErr) { setAddError(phoneErr); return; }
    const emailErr = validateEmail(newEmail, { required: true });
    if (emailErr) { setAddError(emailErr); return; }

    try {
      const cleanEmail = newEmail.trim().toLowerCase();
      const roleObj = roles.find((r) => String(r.role_id) === String(newRoleId));
      await api.createStaff({
        first_name: newFirstName,
        last_name: newLastName,
        username: newUsername.trim(),
        password: newPassword,
        role_id: Number(newRoleId),
        email: cleanEmail,
        phone: newPhone,
      });

      setCreatedCreds({
        name: `${newFirstName} ${newLastName}`,
        role: roleObj?.role_name || 'Staff',
        username: newUsername.trim(),
        email: cleanEmail,
        password: newPassword,
      });
      setCopiedCreds(false);
      setShowAddModal(false);
      setNewFirstName('');
      setNewLastName('');
      setNewUsername('');
      setNewPassword('');
      setNewEmail('');
      setNewPhone('');
      loadData();
    } catch (err) {
      setAddError(err.message || 'Failed to create staff account');
    }
  }

  async function handleCopyCredentials() {
    if (!createdCreds) return;
    const text =
      `AURELMONT HOUSE PMS Login Credentials\n` +
      `Name: ${createdCreds.name}\n` +
      `Role: ${createdCreds.role}\n` +
      `Login Email: ${createdCreds.email}\n` +
      `Username: ${createdCreds.username}\n` +
      `Password: ${createdCreds.password}\n` +
      `URL: ${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      await showAlert({ title: 'Staff Login Credentials', message: text });
    }
  }

  async function handleAdminResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setResettingPassword(true);
    try {
      const res = await adminResetStaffPassword({
        staffId: resetTarget.staff_id,
        newPassword: resetNewPassword,
      });
      if (!res.success) {
        showToast({ message: res.error || 'Password reset failed', tone: 'error' });
        return;
      }
      setCreatedCreds({
        name: resetTarget.full_name,
        role: resetTarget.role_name,
        username: resetTarget.username,
        email: resetTarget.email,
        password: resetNewPassword,
        isReset: true,
      });
      setCopiedCreds(false);
      setResetTarget(null);
      setResetNewPassword('');
    } catch (err) {
      showToast({ message: err.message || 'Password reset failed', tone: 'error' });
    } finally {
      setResettingPassword(false);
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Team &amp; Permissions
          </span>
          <h1 className="text-3xl text-[#14213D]">Staff &amp; Access Control</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Create staff accounts directly, manage roles and active status, and share login credentials securely.
          </p>
        </div>
        <button
          onClick={() => {
            setAddError('');
            setShowAddModal(true);
          }}
          className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Staff Member</span>
        </button>
      </div>

      {/* Headcount by Role Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {headcount.map((hc, i) => (
          <div key={i} className="card p-4">
            <span className="text-[#5C574F] text-xs block font-medium">{hc.role_name}</span>
            <span className="stat-number text-2xl text-[#14213D] block mt-1">{hc.active_staff || 0}</span>
            <span className="text-[10px] text-[#5C574F] block">Active Account(s)</span>
          </div>
        ))}
      </div>

      {/* Credentials Handoff Banner */}
      {createdCreds && (
        <div className="card p-5 bg-[#3F5E4D]/15 border border-[#3F5E4D]/30 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs space-y-1">
            <span className="text-[#3F5E4D] font-semibold text-sm block">
              {createdCreds.isReset
                ? `Password Reset for ${createdCreds.name} (${createdCreds.role})`
                : `Account Created — Share Credentials with ${createdCreds.name} (${createdCreds.role})`}
            </span>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#14213D] font-mono pt-1">
              <span><strong>Email:</strong> {createdCreds.email}</span>
              <span><strong>Username:</strong> @{createdCreds.username}</span>
              <span><strong>Password:</strong> {createdCreds.password}</span>
            </div>
            <p className="text-[11px] text-[#5C574F] pt-0.5">
              This password will not be shown again once you dismiss this box.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
            >
              {copiedCreds ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3F5E4D]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#14213D]" />
                  <span>Copy Credentials</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCreatedCreds(null)}
              className="px-3 py-2 text-xs text-[#5C574F] hover:text-[#202322]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Staff Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202322]">
            <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">Staff Name</th>
                <th className="py-3.5 px-5">Username</th>
                <th className="py-3.5 px-5">Role</th>
                <th className="py-3.5 px-5">Contact</th>
                <th className="py-3.5 px-5">Hire Date</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14213D]/10">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#5C574F]">
                    Loading staff members...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#5C574F]">
                    No staff accounts found.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s.staff_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#14213D]">
                      {s.full_name}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#8C3B2B] font-semibold">
                      @{s.username}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#C9C5BC]/25 text-[#14213D]">
                        {s.role_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-mono">{s.phone || 'No phone'}</div>
                      <div className="text-[11px] text-[#5C574F]">{s.email || 'No email'}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#5C574F]">
                      {s.hire_date || 'N/A'}
                    </td>
                    <td className="py-3.5 px-5">
                      {s.is_active ? (
                        <span className="text-[#3F5E4D] font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#3F5E4D]" /> Active
                        </span>
                      ) : (
                        <span className="text-[#8C3B2B] font-semibold inline-flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5 text-[#8C3B2B]" /> Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleToggleStatus(s.staff_id, s.is_active)}
                          className={`text-xs px-3.5 py-1 rounded-full font-semibold transition ${
                            s.is_active
                              ? 'bg-[#8C3B2B]/18 hover:bg-[#8C3B2B]/28 text-[#8C3B2B]'
                              : 'bg-[#3F5E4D]/20 hover:bg-[#3F5E4D]/30 text-[#3F5E4D]'
                          }`}
                        >
                          {s.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        {String(s.role_name || '').toLowerCase() !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(s);
                              setResetNewPassword('');
                            }}
                            className="text-xs px-3 py-1 rounded-full font-semibold bg-[#EEECE6] hover:bg-[#C9C5BC]/25 text-[#14213D] transition"
                          >
                            Reset Password
                          </button>
                        )}
                        {s.can_delete ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(s)}
                            title="Permanently delete unreferenced staff account"
                            className="p-1.5 rounded-full bg-[#8C3B2B]/18 hover:bg-[#8C3B2B]/30 text-[#8C3B2B] transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            title={`Has ${s.reference_count} historical record(s) — deactivate instead`}
                            className="text-[10px] font-mono text-[#5C574F] bg-[#EEECE6] px-2 py-0.5 rounded-full"
                          >
                            {s.reference_count} rec
                          </span>
                        )}
                      </div>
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
        onClose={() => {
          setShowAddModal(false);
          setAddError('');
        }}
        title="Create Staff Account"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddStaff} className="space-y-4 text-xs">
          {addError && (
            <div className="p-3 rounded-[10px] bg-[#8C3B2B]/15 text-[#8C3B2B] font-medium">
              {addError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">First Name *</label>
              <input
                type="text"
                required
                value={newFirstName}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setNewFirstName(sanitizeAlphaInput(e.target.value))}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={newLastName}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setNewLastName(sanitizeAlphaInput(e.target.value))}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">Username *</label>
              <input
                type="text"
                required
                placeholder="e.g. recep2"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Initial Password *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1">System Role *</label>
            <select
              value={newRoleId}
              onChange={(e) => setNewRoleId(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            >
              {roles.map((r) => (
                <option key={r.role_id} value={r.role_id}>
                  {r.role_name} ({r.description})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">Phone (digits only) *</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={15}
                required
                value={newPhone}
                onKeyDown={(e) => handleDigitKeyDown(e)}
                onChange={(e) => setNewPhone(sanitizeDigitsInput(e.target.value, 15))}
                placeholder="923001234567"
                className="w-full input-coastal px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Email *</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="staff@hotel.pk"
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => {
                setShowAddModal(false);
                setAddError('');
              }}
              className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary font-semibold px-5 py-2"
            >
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      {/* ADMIN RESET STAFF PASSWORD MODAL */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => {
          setResetTarget(null);
          setResetNewPassword('');
        }}
        title={resetTarget ? `Reset Password — ${resetTarget.full_name}` : 'Reset Password'}
        maxWidth="max-w-md"
      >
        {resetTarget && (
          <form onSubmit={handleAdminResetPassword} className="space-y-4 text-xs">
            <div className="p-3 rounded-[10px] bg-[#EEECE6] text-[#14213D]">
              Setting a new password for <strong>@{resetTarget.username}</strong> ({resetTarget.role_name}).
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">New Password *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setResetNewPassword('');
                }}
                className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resettingPassword}
                className="btn-primary font-semibold px-5 py-2 disabled:opacity-60"
              >
                {resettingPassword ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
