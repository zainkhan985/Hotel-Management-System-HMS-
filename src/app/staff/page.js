'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  listInviteCodes,
  createInviteCode,
  revokeInviteCode,
} from '../actions/invites';
import Modal from '../../components/Modal';
import {
  PlusCircle,
  CheckCircle2,
  XCircle,
  KeyRound,
  Copy,
  Check,
  Ban,
  Trash2,
} from 'lucide-react';

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [headcount, setHeadcount] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invites, setInvites] = useState([]);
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

  // Invite code generator state
  const [inviteRole, setInviteRole] = useState('');
  const [inviteExpiry, setInviteExpiry] = useState('72');
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [latestCode, setLatestCode] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [inviteError, setInviteError] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      const [stRes, hcRes, rRes, invRes] = await Promise.all([
        api.getStaff(),
        api.getStaffHeadcount(),
        api.getRoles(),
        listInviteCodes(),
      ]);

      if (stRes.success) setStaff(stRes.data);
      if (hcRes.success) setHeadcount(hcRes.data);
      if (rRes.success) {
        setRoles(rRes.data);
        if (rRes.data.length > 0 && !newRoleId) setNewRoleId(rRes.data[0].role_id);
      }
      if (invRes.success) {
        setInvites(invRes.data || []);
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

  async function handleDeleteStaff(staffMember) {
    if (!staffMember?.can_delete) {
      alert('This staff member has historical operational records and cannot be permanently deleted. Deactivate the account instead.');
      return;
    }
    if (!confirm(`Permanently delete unreferenced staff account "${staffMember.full_name}" (@${staffMember.username})? This action cannot be undone.`)) {
      return;
    }

    try {
      await api.deleteStaff(staffMember.staff_id);
      alert(`Staff account "${staffMember.full_name}" permanently deleted.`);
      loadData();
    } catch (err) {
      alert(err.message || 'Delete failed');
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

  async function handleGenerateInvite(e) {
    e.preventDefault();
    setInviteError('');
    setGeneratingInvite(true);
    try {
      const res = await createInviteCode({
        roleName: inviteRole,
        expiresHours: Number(inviteExpiry),
      });
      if (!res.success) {
        setInviteError(res.error || 'Could not create invite code.');
        return;
      }
      setLatestCode(res.code);
      const listRes = await listInviteCodes();
      if (listRes.success) setInvites(listRes.data || []);
    } catch (err) {
      setInviteError(err.message || 'Could not create invite code.');
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleRevokeInvite(inviteId) {
    if (!confirm('Revoke this unused invite code?')) return;
    const res = await revokeInviteCode(inviteId);
    if (res.success) {
      const listRes = await listInviteCodes();
      if (listRes.success) setInvites(listRes.data || []);
    } else {
      alert(res.error || 'Failed to revoke invite code');
    }
  }

  async function handleCopyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 2000);
    } catch {
      alert(`Invite Code: ${code}`);
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            Team &amp; Permissions
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Staff &amp; Access Control</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            Role-based access permissions, team accounts, and single-use onboarding invite codes.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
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
            <span className="text-[#6F7C82] text-xs block font-medium">{hc.role_name}</span>
            <span className="stat-number text-2xl text-[#1F4E5F] block mt-1">{hc.active_staff || 0}</span>
            <span className="text-[10px] text-[#6F7C82] block">Active Account(s)</span>
          </div>
        ))}
      </div>

      {/* Admin Invite Code Generator */}
      <div className="card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1F4E5F]/10">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#E07A5F]" />
              <h2 className="text-xl text-[#1F4E5F]">Staff Onboarding Invite Codes</h2>
            </div>
            <p className="text-xs text-[#6F7C82] mt-1">
              Self-signup at <code className="font-mono text-[#1F4E5F]">/signup</code> requires an active single-use code below. Admin accounts cannot be created via self-signup.
            </p>
          </div>

          <form onSubmit={handleGenerateInvite} className="flex flex-wrap items-center gap-2.5 text-xs">
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="input-coastal px-3 py-2 text-xs"
            >
              <option value="">Any Non-Admin Role</option>
              <option value="Receptionist">Receptionist Only</option>
              <option value="Housekeeping">Housekeeping Only</option>
              <option value="Accountant">Accountant Only</option>
              <option value="Manager">Manager Only</option>
            </select>

            <select
              value={inviteExpiry}
              onChange={(e) => setInviteExpiry(e.target.value)}
              className="input-coastal px-3 py-2 text-xs"
            >
              <option value="24">Expires in 24h</option>
              <option value="72">Expires in 3 days</option>
              <option value="168">Expires in 7 days</option>
            </select>

            <button
              type="submit"
              disabled={generatingInvite}
              className="btn-primary font-semibold px-4 py-2 text-xs disabled:opacity-60"
            >
              {generatingInvite ? 'Generating...' : 'Generate Invite Code'}
            </button>
          </form>
        </div>

        {inviteError && (
          <div className="p-3 rounded-[10px] bg-[#E07A5F]/15 text-[#8F3B26] text-xs font-medium">
            {inviteError}
          </div>
        )}

        {latestCode && (
          <div className="p-4 rounded-[12px] bg-[#5FA392]/18 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <span className="text-[#1E4D42] font-semibold block">New Single-Use Invite Code Ready</span>
              <span className="font-mono text-base font-bold text-[#1F4E5F] tracking-wider">
                {latestCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleCopyCode(latestCode)}
              className="btn-secondary flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
            >
              {copiedCode === latestCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5FA392]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#1F4E5F]" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#22313A]">
            <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Invite Code</th>
                <th className="py-3 px-4">Allowed Role</th>
                <th className="py-3 px-4">Issued By</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Expires (UTC)</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F4E5F]/10">
              {invites.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-6 text-center text-[#6F7C82]">
                    No invite codes generated yet.
                  </td>
                </tr>
              ) : (
                invites.map((inv) => {
                  const isUsed = Boolean(inv.used_at);
                  const isRevoked = Boolean(inv.is_revoked);
                  const isExpired = Boolean(inv.is_expired);
                  const isActive = !isUsed && !isRevoked && !isExpired;

                  return (
                    <tr key={inv.invite_id} className="hover:bg-[#F4EFE6]/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#1F4E5F]">
                        {inv.code}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#8FBFB0]/25 text-[#1F4E5F]">
                          {inv.role_name || 'Any Non-Admin'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#6F7C82]">
                        {inv.created_by_name || 'Admin'}
                      </td>
                      <td className="py-3 px-4">
                        {isUsed ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#5FA392]/20 text-[#1E4D42]">
                            Used by {inv.used_by_name || inv.used_by_email}
                          </span>
                        ) : isRevoked ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E07A5F]/20 text-[#8F3B26]">
                            Revoked
                          </span>
                        ) : isExpired ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#6F7C82]/15 text-[#6F7C82]">
                            Expired
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E9B949]/25 text-[#73530B]">
                            Active &amp; Unused
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#6F7C82]">
                        {inv.expires_at}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {isActive ? (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(inv.code)}
                              className="p-1.5 rounded-full bg-[#F4EFE6] hover:bg-[#8FBFB0]/25 text-[#1F4E5F] transition"
                              title="Copy Invite Code"
                            >
                              {copiedCode === inv.code ? (
                                <Check className="w-3.5 h-3.5 text-[#5FA392]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeInvite(inv.invite_id)}
                              className="p-1.5 rounded-full bg-[#E07A5F]/18 hover:bg-[#E07A5F]/28 text-[#8F3B26] transition"
                              title="Revoke Code"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#6F7C82]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Staff Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#22313A]">
            <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold uppercase tracking-wider text-[11px]">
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
            <tbody className="divide-y divide-[#1F4E5F]/10">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#6F7C82]">
                    Loading staff members...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#6F7C82]">
                    No staff accounts found.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr key={s.staff_id} className="hover:bg-[#F4EFE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#1F4E5F]">
                      {s.full_name}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#E07A5F] font-semibold">
                      @{s.username}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#8FBFB0]/25 text-[#1F4E5F]">
                        {s.role_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div>{s.phone || 'No phone'}</div>
                      <div className="text-[11px] text-[#6F7C82]">{s.email || 'No email'}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#6F7C82]">
                      {s.hire_date || 'N/A'}
                    </td>
                    <td className="py-3.5 px-5">
                      {s.is_active ? (
                        <span className="text-[#1E4D42] font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#5FA392]" /> Active
                        </span>
                      ) : (
                        <span className="text-[#8F3B26] font-semibold inline-flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5 text-[#E07A5F]" /> Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleToggleStatus(s.staff_id, s.is_active)}
                          className={`text-xs px-3.5 py-1 rounded-full font-semibold transition ${
                            s.is_active
                              ? 'bg-[#E07A5F]/18 hover:bg-[#E07A5F]/28 text-[#8F3B26]'
                              : 'bg-[#5FA392]/20 hover:bg-[#5FA392]/30 text-[#1E4D42]'
                          }`}
                        >
                          {s.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        {s.can_delete ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(s)}
                            title="Permanently delete unreferenced staff account"
                            className="p-1.5 rounded-full bg-[#E07A5F]/18 hover:bg-[#E07A5F]/30 text-[#8F3B26] transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            title={`Has ${s.reference_count} historical record(s) — deactivate instead`}
                            className="text-[10px] font-mono text-[#6F7C82] bg-[#F4EFE6] px-2 py-0.5 rounded-full"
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
        onClose={() => setShowAddModal(false)}
        title="Add Staff Member"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddStaff} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[#6F7C82] block mb-1">First Name *</label>
              <input
                type="text"
                required
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={newLastName}
                onChange={(e) => setNewLastName(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[#6F7C82] block mb-1">Username *</label>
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
              <label className="text-[#6F7C82] block mb-1">Password *</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="text-[#6F7C82] block mb-1">System Role *</label>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[#6F7C82] block mb-1">Phone</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0300-xxxxxxx"
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#6F7C82] block mb-1">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@hotel.pk"
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary font-semibold px-5 py-2"
            >
              Create Staff Account
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
