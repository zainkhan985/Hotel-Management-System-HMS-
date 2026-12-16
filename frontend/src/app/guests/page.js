'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  validateEmail,
  validateAlphaOnly,
  sanitizeAlphaInput,
  handleAlphaKeyDown,
  validateCountryPhone,
  validateCnic,
  sanitizeDigitsInput,
  handleDigitKeyDown,
} from '../../lib/validators';
import PhoneWithCountryCode from '../../components/PhoneWithCountryCode';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import { Search, PlusCircle, Eye, AlertTriangle } from 'lucide-react';

export default function GuestsPage() {
  const { showToast } = useDialog();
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
    phone_country_code: '',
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

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const guestIdParam = new URLSearchParams(window.location.search).get('guestId');
      if (guestIdParam) {
        openGuestDetail(Number(guestIdParam));
      }
    }
  }, []);

  async function openGuestDetail(id) {
    try {
      const res = await api.getGuest(id);
      if (res.success) {
        setSelectedGuest(res.data);
        setShowDetailModal(true);
      }
    } catch (err) {
      showToast({ message: err.message || 'Could not fetch guest details', tone: 'error' });
    }
  }

  async function handleCreateGuest(e) {
    e.preventDefault();
    const firstErr = validateAlphaOnly(formData.first_name, { required: true, minLength: 2, maxLength: 50 });
    if (firstErr) { showToast({ message: firstErr, tone: 'warning' }); return; }
    const lastErr = validateAlphaOnly(formData.last_name, { required: true, minLength: 2, maxLength: 50 });
    if (lastErr) { showToast({ message: lastErr, tone: 'warning' }); return; }
    const phoneErr = validateCountryPhone(formData.phone_country_code, formData.phone, { required: true });
    if (phoneErr) { showToast({ message: phoneErr, tone: 'warning' }); return; }
    if (formData.city) {
      const cityErr = validateAlphaOnly(formData.city, { required: false, minLength: 2, maxLength: 50 });
      if (cityErr) { showToast({ message: cityErr, tone: 'warning' }); return; }
    }
    if (formData.nationality) {
      const natErr = validateAlphaOnly(formData.nationality, { required: false, minLength: 2, maxLength: 50 });
      if (natErr) { showToast({ message: natErr, tone: 'warning' }); return; }
    }
    const emailErr = validateEmail(formData.email);
    if (emailErr) {
      showToast({ message: emailErr, tone: 'warning' });
      return;
    }
    if (formData.id_type === 'CNIC') {
      const cnicErr = validateCnic(formData.id_number, { required: true });
      if (cnicErr) { showToast({ message: cnicErr, tone: 'warning' }); return; }
    } else if (formData.id_type === 'Passport') {
      if (!/^\d{6,12}$/.test(String(formData.id_number || '').trim())) {
        showToast({ message: 'Passport number must be 6 to 12 digits (numbers only).', tone: 'warning' });
        return;
      }
    } else if (!formData.id_number || !String(formData.id_number).trim()) {
      showToast({
        message: 'ID card number is required (CNIC 13 digits, or Passport/License if applicable).',
        tone: 'warning',
      });
      return;
    }
    try {
      const res = await api.createGuest(formData);
      if (res.success) {
        if (res.data.duplicateWarning) {
          showToast({ message: res.data.duplicateWarning, tone: 'warning' });
        } else {
          showToast({ message: 'Guest registered successfully!', tone: 'success' });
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
      showToast({ message: err.message || 'Registration failed', tone: 'error' });
    }
  }

  async function handleUpdateId(e) {
    e.preventDefault();
    if (!selectedGuest) return;

    const firstErr = validateAlphaOnly(selectedGuest.first_name, { required: true, minLength: 2, maxLength: 50 });
    if (firstErr) { showToast({ message: firstErr, tone: 'warning' }); return; }
    const lastErr = validateAlphaOnly(selectedGuest.last_name, { required: true, minLength: 2, maxLength: 50 });
    if (lastErr) { showToast({ message: lastErr, tone: 'warning' }); return; }
    if (selectedGuest.phone_country_code || selectedGuest.phone) {
      const phoneErr = validateCountryPhone(selectedGuest.phone_country_code, selectedGuest.phone, { required: true });
      if (phoneErr) { showToast({ message: phoneErr, tone: 'warning' }); return; }
    }
    if (selectedGuest.email) {
      const emailErr = validateEmail(selectedGuest.email);
      if (emailErr) { showToast({ message: emailErr, tone: 'warning' }); return; }
    }
    if (selectedGuest.city) {
      const cityErr = validateAlphaOnly(selectedGuest.city, { required: false, minLength: 2, maxLength: 50 });
      if (cityErr) { showToast({ message: cityErr, tone: 'warning' }); return; }
    }
    const rawId = String(selectedGuest.id_number || '').trim();
    const idTypeVal = selectedGuest.id_type || 'CNIC';
    if (!rawId) {
      showToast({ message: `Please enter the ${idTypeVal} document number.`, tone: 'warning' });
      return;
    }
    if (idTypeVal === 'CNIC') {
      const cnicErr = validateCnic(rawId, { required: true });
      if (cnicErr) { showToast({ message: cnicErr, tone: 'warning' }); return; }
    } else if (idTypeVal === 'Passport') {
      if (!/^\d{6,12}$/.test(rawId)) {
        showToast({ message: 'Passport number must be 6 to 12 digits (numbers only).', tone: 'warning' });
        return;
      }
    } else if (!/^[A-Za-z0-9-]{6,20}$/.test(rawId)) {
      showToast({ message: 'ID number must be 6 to 20 valid characters.', tone: 'warning' });
      return;
    }

    try {
      await api.updateGuest(selectedGuest.guest_id, {
        first_name: selectedGuest.first_name,
        last_name: selectedGuest.last_name,
        email: selectedGuest.email || null,
        phone_country_code: selectedGuest.phone_country_code || null,
        phone: selectedGuest.phone,
        id_type: selectedGuest.id_type,
        id_number: selectedGuest.id_number,
        address: selectedGuest.address,
        city: selectedGuest.city
      });
      showToast({ message: 'Guest profile updated!', tone: 'success' });
      openGuestDetail(selectedGuest.guest_id);
      loadGuests();
    } catch (err) {
      showToast({ message: err.message || 'Update failed', tone: 'error' });
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Guestbook
          </span>
          <h1 className="text-3xl text-[#14213D]">Guests Directory</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Returning guest profiles, lifetime spend metrics, ID documents, and visit histories.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Register New Guest</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#5C574F] absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="Search by name, phone, email, CNIC..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadGuests()}
            className="w-full input-coastal pl-9 pr-4 py-2 text-xs placeholder-[#5C574F]/70"
          />
        </div>

        <div className="flex items-center gap-2.5 text-xs w-full sm:w-auto">
          <span className="text-[#5C574F]">ID Verification:</span>
          <select
            value={idFilter}
            onChange={(e) => setIdFilter(e.target.value)}
            className="input-coastal px-3.5 py-2 text-xs"
          >
            <option value="">All Guests</option>
            <option value="1">ID Complete (Verified)</option>
            <option value="0">Missing ID (Pending)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202322]">
            <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">Guest</th>
                <th className="py-3.5 px-5">Contact Info</th>
                <th className="py-3.5 px-5">City / Nationality</th>
                <th className="py-3.5 px-5">ID Document</th>
                <th className="py-3.5 px-5 text-center">Visits</th>
                <th className="py-3.5 px-5 text-right">Lifetime Spend</th>
                <th className="py-3.5 px-5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14213D]/10">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#5C574F]">
                    Loading guest directory...
                  </td>
                </tr>
              ) : guests.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-[#5C574F]">
                    No guests found in the directory.
                  </td>
                </tr>
              ) : (
                guests.map((g) => (
                  <tr key={g.guest_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#14213D] text-sm">{g.full_name}</div>
                      <div className="text-[11px] text-[#5C574F]">Gender: {g.gender || 'N/A'}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="text-[#202322]">{g.phone}</div>
                      <div className="text-[11px] text-[#5C574F]">{g.email || 'No email'}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div>{g.city || 'Unknown'}</div>
                      <div className="text-[11px] text-[#5C574F]">{g.nationality || 'Pakistani'}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      {g.id_complete ? (
                        <div>
                          <span className="font-semibold text-[#3F5E4D]">{g.id_type}: </span>
                          <span className="font-mono text-[#14213D]">{g.id_number}</span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A6B2F] bg-[#9A6B2F]/25 px-2.5 py-0.5 rounded-full">
                          <AlertTriangle className="w-3 h-3" /> Missing ID
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-center font-medium text-[#14213D]">
                      {g.total_reservations || 0}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#14213D]">
                      PKR {Number(g.lifetime_spent || 0).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button
                        onClick={() => openGuestDetail(g.guest_id)}
                        className="p-2 rounded-full bg-[#EEECE6] hover:bg-[#C9C5BC]/25 text-[#14213D] transition"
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
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 surface-subtle p-4 text-center">
              <div>
                <span className="text-[#5C574F] block">Reservations</span>
                <span className="stat-number text-2xl text-[#14213D] block mt-0.5">{selectedGuest.reservations_count || 0}</span>
              </div>
              <div>
                <span className="text-[#5C574F] block">Stays Completed</span>
                <span className="stat-number text-2xl text-[#14213D] block mt-0.5">{selectedGuest.stays_count || 0}</span>
              </div>
              <div>
                <span className="text-[#5C574F] block">Lifetime Billed</span>
                <span className="text-lg font-bold text-[#3F5E4D] font-mono block mt-1">
                  PKR {Number(selectedGuest.lifetime_billed || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <form onSubmit={handleUpdateId} className="space-y-3 surface-subtle p-4">
              <h4 className="font-semibold text-[#14213D] text-sm">Guest Details &amp; Identity Document</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[#5C574F] block mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={selectedGuest.first_name || ''}
                    onKeyDown={handleAlphaKeyDown}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, first_name: sanitizeAlphaInput(e.target.value) })}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={selectedGuest.last_name || ''}
                    onKeyDown={handleAlphaKeyDown}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, last_name: sanitizeAlphaInput(e.target.value) })}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
              </div>

              <PhoneWithCountryCode
                countryCode={selectedGuest.phone_country_code || ''}
                phone={selectedGuest.phone || ''}
                onChangeCountryCode={(val) =>
                  setSelectedGuest((prev) => ({ ...prev, phone_country_code: val }))
                }
                onChangePhone={(val) =>
                  setSelectedGuest((prev) => ({ ...prev, phone: val }))
                }
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-[#5C574F] block mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="guest@example.com"
                    value={selectedGuest.email || ''}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, email: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">ID Document Type</label>
                  <select
                    value={selectedGuest.id_type || 'CNIC'}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, id_type: e.target.value })}
                    className="w-full input-coastal px-3 py-1.5"
                  >
                    <option value="CNIC">CNIC</option>
                    <option value="Passport">Passport</option>
                    <option value="License">Driving License</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">ID Document Number *</label>
                  <input
                    type="text"
                    required
                    inputMode={selectedGuest.id_type === 'CNIC' || selectedGuest.id_type === 'Passport' ? 'numeric' : 'text'}
                    maxLength={selectedGuest.id_type === 'CNIC' ? 13 : selectedGuest.id_type === 'Passport' ? 12 : 20}
                    value={selectedGuest.id_number || ''}
                    onKeyDown={selectedGuest.id_type === 'CNIC' || selectedGuest.id_type === 'Passport' ? handleDigitKeyDown : undefined}
                    onChange={(e) => {
                      const t = selectedGuest.id_type;
                      const val = t === 'CNIC'
                        ? sanitizeDigitsInput(e.target.value, 13)
                        : t === 'Passport'
                        ? sanitizeDigitsInput(e.target.value, 12)
                        : e.target.value;
                      setSelectedGuest({ ...selectedGuest, id_number: val });
                    }}
                    placeholder="Document number"
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">City</label>
                  <input
                    type="text"
                    value={selectedGuest.city || ''}
                    onKeyDown={handleAlphaKeyDown}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, city: sanitizeAlphaInput(e.target.value) })}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-[#5C574F] block mb-1">Address</label>
                  <input
                    type="text"
                    value={selectedGuest.address || ''}
                    onChange={(e) => setSelectedGuest({ ...selectedGuest, address: e.target.value })}
                    className="w-full input-coastal px-3 py-1.5"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="btn-primary font-semibold px-5 py-1.5"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>

            <div>
              <h4 className="font-semibold text-[#14213D] text-sm mb-2">Reservation History</h4>
              <div className="surface-subtle overflow-x-auto max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFEAE0] text-[#5C574F] text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Code</th>
                      <th className="py-2.5 px-3">Dates</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#14213D]/10 bg-[#F7F4EE]">
                    {selectedGuest.reservations?.map((r) => (
                      <tr key={r.reservation_id} className="hover:bg-[#EEECE6]/60">
                        <td className="py-2.5 px-3 font-mono text-[#14213D] font-bold">{r.code}</td>
                        <td className="py-2.5 px-3 text-[#5C574F]">{r.check_in_date} &rarr; {r.check_out_date}</td>
                        <td className="py-2.5 px-3 capitalize"><span className="text-[#202322]">{r.status}</span></td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#14213D]">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">First Name *</label>
              <input
                type="text"
                required
                value={formData.first_name}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setFormData({ ...formData, first_name: sanitizeAlphaInput(e.target.value) })}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={formData.last_name}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setFormData({ ...formData, last_name: sanitizeAlphaInput(e.target.value) })}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <PhoneWithCountryCode
            countryCode={formData.phone_country_code}
            phone={formData.phone}
            onChangeCountryCode={(val) =>
              setFormData((prev) => ({ ...prev, phone_country_code: val }))
            }
            onChangePhone={(val) =>
              setFormData((prev) => ({ ...prev, phone: val }))
            }
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">Email</label>
              <input
                type="email"
                placeholder="guest@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Gender</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">ID Document Type</label>
              <select
                value={formData.id_type}
                onChange={(e) => setFormData({ ...formData, id_type: e.target.value, id_number: '' })}
                className="w-full input-coastal px-3 py-2"
              >
                <option value="CNIC">CNIC (Pakistan)</option>
                <option value="Passport">Passport</option>
                <option value="License">Driving License</option>
                <option value="Other">Other Official ID</option>
              </select>
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">ID Document Number *</label>
              <input
                type="text"
                required
                inputMode={formData.id_type === 'CNIC' || formData.id_type === 'Passport' ? 'numeric' : 'text'}
                maxLength={formData.id_type === 'CNIC' ? 13 : formData.id_type === 'Passport' ? 12 : 20}
                placeholder={
                  formData.id_type === 'CNIC'
                    ? '3520212345671 (13 digits)'
                    : formData.id_type === 'Passport'
                    ? 'Digits only (6-12 digits)'
                    : 'Enter ID number'
                }
                value={formData.id_number}
                onKeyDown={formData.id_type === 'CNIC' || formData.id_type === 'Passport' ? (e) => handleDigitKeyDown(e) : undefined}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    id_number:
                      formData.id_type === 'CNIC'
                        ? sanitizeDigitsInput(e.target.value, 13)
                        : formData.id_type === 'Passport'
                        ? sanitizeDigitsInput(e.target.value, 12)
                        : e.target.value,
                  })
                }
                className="w-full input-coastal px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#5C574F] block mb-1">City</label>
              <input
                type="text"
                value={formData.city}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setFormData({ ...formData, city: sanitizeAlphaInput(e.target.value) })}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
            <div>
              <label className="text-[#5C574F] block mb-1">Nationality</label>
              <input
                type="text"
                value={formData.nationality}
                onKeyDown={handleAlphaKeyDown}
                onChange={(e) => setFormData({ ...formData, nationality: sanitizeAlphaInput(e.target.value) })}
                className="w-full input-coastal px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary font-semibold px-5 py-2"
            >
              Register Guest
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
