'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import Modal from '../../components/Modal';
import {
  Users,
  Search,
  PlusCircle,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard
} from 'lucide-react';

export default function GuestsPage() {
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [idFilter, setIdFilter] = useState('');

  // Modals
  const [selectedGuest, setSelectedGuest] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // New guest form
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    gender: 'M',
    date_of_birth: '',
    phone: '',
    email: '',
    nationality: 'Pakistani',
    city: 'Lahore',
    address: '',
    id_type: 'CNIC',
    id_number: ''
  });

  async function loadGuests() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (idFilter) params.append('id_complete', idFilter);

      const res = await api.getGuests(params.toString());
      if (res.success) {
        setGuests(res.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGuests();
  }, [idFilter]);

  async function openGuestDetail(id) {
    try {
      const res = await api.getGuest(id);
      if (res.success) {
        setSelectedGuest(res.data);
        setShowDetailModal(true);
      }
    } catch (err) {
      alert(err.message || 'Could not fetch guest details');
    }
  }

  async function handleCreateGuest(e) {
    e.preventDefault();
    try {
      const res = await api.createGuest(formData);
      if (res.success) {
        if (res.data.duplicateWarning) {
          alert(res.data.duplicateWarning);
        } else {
          alert('Guest registered successfully!');
        }
        setShowAddModal(false);
        setFormData({
          first_name: '',
          last_name: '',
          gender: 'M',
          date_of_birth: '',
          phone: '',
          email: '',
          nationality: 'Pakistani',
          city: '',
          address: '',
          id_type: 'CNIC',
          id_number: ''
        });
        loadGuests();
      }
    } catch (err) {
      alert(err.message || 'Registration failed');
    }
  }

  async function handleUpdateId(e) {
    e.preventDefault();
    if (!selectedGuest) return;
    try {
      await api.updateGuest(selectedGuest.guest_id, {
        id_type: selectedGuest.id_type,
        id_number: selectedGuest.id_number,
        address: selectedGuest.address,
        city: selectedGuest.city
      });
      alert('Guest profile updated!');
      openGuestDetail(selectedGuest.guest_id);
      loadGuests();
    } catch (err) {
      alert(err.message || 'Update failed');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Guests Directory</h1>
          <p className="text-sm text-slate-400 mt-1">
            Returning guest profiles, lifetime spent metrics, ID documents, and visit histories.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Register New Guest</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search by name, phone, email, CNIC..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadGuests()}
            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
          />
        </div>

        <div className="flex items-center gap-2 text-xs w-full sm:w-auto">
          <span className="text-slate-400">ID Verification:</span>
          <select
            value={idFilter}
            onChange={(e) => setIdFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white text-xs focus:outline-none"
          >
            <option value="">All Guests</option>
            <option value="1">ID Complete (Verified)</option>
            <option value="0">Missing ID (Pending)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Guest</th>
                <th className="py-3.5 px-4">Contact Info</th>
                <th className="py-3.5 px-4">City / Nationality</th>
                <th className="py-3.5 px-4">ID Document</th>
                <th className="py-3.5 px-4 text-center">Visits</th>
                <th className="py-3.5 px-4 text-right">Lifetime Spend</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    Loading guest directory...
                  </td>
                </tr>
              ) : guests.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    No guests found.
                  </td>
                </tr>
              ) : (
                guests.map((g) => (
                  <tr key={g.guest_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white text-sm">{g.full_name}</div>
                      <div className="text-[11px] text-slate-500">Gender: {g.gender || 'N/A'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-200">{g.phone}</div>
                      <div className="text-[11px] text-slate-400">{g.email || 'No email'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div>{g.city || 'Unknown'}</div>
                      <div className="text-[11px] text-slate-500">{g.nationality || 'Pakistani'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {g.id_complete ? (
                        <div>
                          <span className="font-medium text-emerald-400">{g.id_type}: </span>
                          <span className="font-mono text-slate-200">{g.id_number}</span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" /> Missing ID
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-medium text-slate-200">
                      {g.total_reservations || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-medium text-white">
                      PKR {Number(g.lifetime_spent || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => openGuestDetail(g.guest_id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                        title="View Guest History & Profile"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* GUEST DETAIL MODAL */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={selectedGuest ? `${selectedGuest.full_name}'s Profile` : 'Guest Profile'}
        maxWidth="max-w-2xl"
      >
        {selectedGuest && (
          <div className="space-y-6 text-xs">
            {/* Stats Card */}
            <div className="grid grid-cols-3 gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800 text-center">
              <div>
                <span className="text-slate-500 block">Reservations</span>
                <span className="text-lg font-bold text-white block mt-0.5">{selectedGuest.reservations_count || 0}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Stays Completed</span>
                <span className="text-lg font-bold text-white block mt-0.5">{selectedGuest.stays_count || 0}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Lifetime Billed</span>
                <span className="text-lg font-bold text-emerald-400 font-mono block mt-0.5">
                  PKR {Number(selectedGuest.lifetime_billed || 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Editable Profile & ID Form */}
            <form onSubmit={handleUpdateId} className="space-y-3 bg-slate-800/40 p-4 rounded-xl border border-slate-700/60">
              <h4 className="font-semibold text-white text-sm">Guest Details &amp; Identity Document</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">ID Document Type</label>
                  <select
                    value={selectedGuest.id_type || 'CNIC'}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, id_type: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  >
                    <option value="CNIC">CNIC</option>
                    <option value="Passport">Passport</option>
                    <option value="License">Driving License</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">ID Document Number</label>
                  <input
                    type="text"
                    value={selectedGuest.id_number || ''}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, id_number: e.target.value })}
                    placeholder="Document number"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">City</label>
                  <input
                    type="text"
                    value={selectedGuest.city || ''}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, city: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Address</label>
                  <input
                    type="text"
                    value={selectedGuest.address || ''}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, address: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-500 text-white font-medium px-4 py-1.5 rounded-lg transition"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>

            {/* Visit History */}
            <div>
              <h4 className="font-semibold text-white text-sm mb-2">Reservation History</h4>
              <div className="border border-slate-800 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
                    <tr>
                      <th className="py-2 px-3">Code</th>
                      <th className="py-2 px-3">Dates</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {selectedGuest.reservations?.map((r) => (
                      <tr key={r.reservation_id} className="hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-mono text-blue-400 font-bold">{r.code}</td>
                        <td className="py-2 px-3 text-slate-300">{r.check_in_date} &rarr; {r.check_out_date}</td>
                        <td className="py-2 px-3 capitalize"><span className="text-slate-200">{r.status}</span></td>
                        <td className="py-2 px-3 text-right font-mono text-white">
                          {r.total_amount ? `PKR ${Number(r.total_amount).toLocaleString()}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* REGISTER GUEST MODAL */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Register New Hotel Guest"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateGuest} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">First Name *</label>
              <input
                type="text"
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">Phone Number *</label>
              <input
                type="text"
                required
                placeholder="0300-1234567"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Email</label>
              <input
                type="email"
                placeholder="guest@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Gender</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">ID Document Type</label>
              <select
                value={formData.id_type}
                onChange={(e) => setFormData({ ...formData, id_type: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="CNIC">CNIC (Pakistan)</option>
                <option value="Passport">Passport</option>
                <option value="License">Driving License</option>
                <option value="Other">Other Official ID</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">ID Document Number</label>
              <input
                type="text"
                placeholder="e.g. 35202-1234567-1"
                value={formData.id_number}
                onChange={(e) => setFormData({ ...formData, id_number: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400 block mb-1">City</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Nationality</label>
              <input
                type="text"
                value={formData.nationality}
                onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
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
              Register Guest
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
