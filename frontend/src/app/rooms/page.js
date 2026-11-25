'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  BedDouble,
  Sparkles,
  Wrench,
  CheckCircle,
  PlusCircle,
  Filter,
  Users,
  Info
} from 'lucide-react';

export default function RoomsPage() {
  const [rooms, setRooms] = useState([]);
  const [counts, setCounts] = useState({});
  const [roomTypes, setRoomTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [floorFilter, setFloorFilter] = useState('');

  // Modals
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [newStatus, setNewStatus] = useState('maintenance');

  // New room fields
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState(1);
  const [newRoomTypeId, setNewRoomTypeId] = useState('');
  const [newRoomNotes, setNewRoomNotes] = useState('');

  async function loadRooms() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (floorFilter) params.append('floor', floorFilter);

      const res = await api.getRooms(params.toString());
      if (res.success) {
        setRooms(res.data);
        setCounts(res.counts || {});
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadTypes() {
    try {
      const res = await api.getRoomTypes();
      if (res.success) {
        setRoomTypes(res.data);
        if (res.data.length > 0) setNewRoomTypeId(res.data[0].room_type_id);
      }
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    loadRooms();
    loadTypes();
  }, [statusFilter, floorFilter]);

  async function handleStatusUpdate(e) {
    e.preventDefault();
    if (!selectedRoom) return;
    try {
      await api.updateRoomStatus(selectedRoom.room_id, newStatus, statusNote);
      alert(`Room ${selectedRoom.room_number} status updated to ${newStatus}`);
      setShowStatusModal(false);
      loadRooms();
    } catch (err) {
      alert(err.message || 'Status update failed');
    }
  }

  async function handleAddRoom(e) {
    e.preventDefault();
    try {
      await api.createRoom({
        room_number: newRoomNumber,
        floor: Number(newRoomFloor),
        room_type_id: Number(newRoomTypeId),
        notes: newRoomNotes
      });
      alert(`Room ${newRoomNumber} created successfully!`);
      setShowAddModal(false);
      setNewRoomNumber('');
      loadRooms();
    } catch (err) {
      alert(err.message || 'Failed to add room');
    }
  }

  // Group rooms by floor for floor plan view
  const floorMap = {};
  rooms.forEach((r) => {
    const f = r.floor || 'G';
    if (!floorMap[f]) floorMap[f] = [];
    floorMap[f].push(r);
  });
  const sortedFloors = Object.keys(floorMap).sort((a, b) => Number(a) - Number(b));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Rooms &amp; Floor Plan</h1>
          <p className="text-sm text-slate-400 mt-1">
            Visual room map, occupancy statuses, housekeeping status, and maintenance controls.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add New Room</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Status Pills */}
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
          {[
            { label: 'All Rooms', value: '', count: rooms.length },
            { label: 'Available', value: 'available', count: counts.available || 0, color: 'text-emerald-400' },
            { label: 'Occupied', value: 'occupied', count: counts.occupied || 0, color: 'text-rose-400' },
            { label: 'Cleaning', value: 'cleaning', count: counts.cleaning || 0, color: 'text-amber-400' },
            { label: 'Maintenance', value: 'maintenance', count: counts.maintenance || 0, color: 'text-slate-400' }
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setStatusFilter(item.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition whitespace-nowrap ${
                statusFilter === item.value
                  ? 'bg-blue-600 text-white font-semibold shadow-sm'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span>{item.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full bg-slate-900 ${item.color || 'text-slate-400'}`}>
                {item.count}
              </span>
            </button>
          ))}
        </div>

        {/* Floor Filter */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Filter Floor:</span>
          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white text-xs focus:outline-none"
          >
            <option value="">All Floors</option>
            {[1, 2, 3, 4, 5].map((f) => (
              <option key={f} value={f}>Floor {f}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Floor Plan Display */}
      {loading ? (
        <div className="py-20 text-center text-slate-500 text-sm">
          Loading rooms and floors...
        </div>
      ) : sortedFloors.length === 0 ? (
        <div className="py-20 text-center text-slate-500 text-sm">
          No rooms found matching filters.
        </div>
      ) : (
        <div className="space-y-8">
          {sortedFloors.map((floorNum) => (
            <div key={floorNum} className="space-y-3">
              <div className="flex items-center gap-3 pb-1 border-b border-slate-800">
                <span className="text-sm font-bold text-white tracking-wider uppercase">
                  Floor {floorNum}
                </span>
                <span className="text-xs text-slate-500">
                  ({floorMap[floorNum].length} Rooms)
                </span>
              </div>

              {/* Grid of rooms */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {floorMap[floorNum].map((room) => {
                  const isAvailable = room.status === 'available';
                  const isOccupied = room.status === 'occupied';
                  const isCleaning = room.status === 'cleaning';
                  const isMaint = room.status === 'maintenance';

                  return (
                    <div
                      key={room.room_id}
                      className={`p-4 rounded-2xl border transition-all relative flex flex-col justify-between ${
                        isAvailable
                          ? 'bg-slate-900/90 border-emerald-500/30 hover:border-emerald-500'
                          : isOccupied
                          ? 'bg-slate-900/90 border-rose-500/30 hover:border-rose-500'
                          : isCleaning
                          ? 'bg-slate-900/90 border-amber-500/30 hover:border-amber-500'
                          : 'bg-slate-900/90 border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        {/* Top info */}
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-xl font-extrabold text-white font-mono block">
                              {room.room_number}
                            </span>
                            <span className="text-xs text-slate-400 font-medium block">
                              {room.room_type}
                            </span>
                          </div>
                          <StatusBadge status={room.status} />
                        </div>

                        {/* Middle info */}
                        <div className="mt-3 space-y-1 text-xs text-slate-300">
                          <div className="text-slate-400 flex items-center justify-between">
                            <span>Base Rate:</span>
                            <span className="font-mono text-white font-medium">
                              PKR {Number(room.base_price).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-slate-400 flex items-center justify-between">
                            <span>Capacity:</span>
                            <span>{room.max_adults} Adults, {room.max_children} Kids</span>
                          </div>

                          {/* Occupied Details */}
                          {isOccupied && room.current_guest && (
                            <div className="mt-2.5 p-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-[11px]">
                              <span className="text-rose-400 font-semibold block">{room.current_guest}</span>
                              <span className="text-slate-400 block mt-0.5">Dep: {room.expected_check_out || 'N/A'}</span>
                            </div>
                          )}

                          {/* Notes */}
                          {room.notes && (
                            <div className="mt-2 text-[11px] text-slate-400 italic bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                              &ldquo;{room.notes}&rdquo;
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom action button */}
                      <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider">{room.bed_type}</span>
                        <button
                          onClick={() => {
                            setSelectedRoom(room);
                            setNewStatus(room.status === 'maintenance' ? 'available' : 'maintenance');
                            setStatusNote(room.notes || '');
                            setShowStatusModal(true);
                          }}
                          className="text-xs text-blue-400 hover:text-blue-300 font-medium"
                        >
                          Change Status
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* UPDATE STATUS MODAL */}
      <Modal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        title={selectedRoom ? `Update Room ${selectedRoom.room_number}` : 'Room Status'}
        maxWidth="max-w-md"
      >
        {selectedRoom && (
          <form onSubmit={handleStatusUpdate} className="space-y-4 text-xs">
            <div>
              <span className="text-slate-400 block mb-1">Current Status</span>
              <div className="p-2 bg-slate-950 rounded-lg text-white font-medium capitalize">
                {selectedRoom.status}
              </div>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">New Room Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="available">Available</option>
                <option value="maintenance">Maintenance (Block Room)</option>
                <option value="cleaning">Cleaning</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Status Notes / Reason</label>
              <input
                type="text"
                placeholder="e.g. AC repair, plumbing check"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowStatusModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium"
              >
                Save Room Status
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ADD ROOM MODAL */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add New Room to Hotel"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddRoom} className="space-y-4 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Room Number *</label>
            <input
              type="text"
              required
              placeholder="e.g. 502"
              value={newRoomNumber}
              onChange={(e) => setNewRoomNumber(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Floor Number</label>
            <input
              type="number"
              min="1"
              max="20"
              required
              value={newRoomFloor}
              onChange={(e) => setNewRoomFloor(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Room Type</label>
            <select
              value={newRoomTypeId}
              onChange={(e) => setNewRoomTypeId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {roomTypes.map((t) => (
                <option key={t.room_type_id} value={t.room_type_id}>
                  {t.name} (PKR {Number(t.base_price).toLocaleString()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Corner room, garden view"
              value={newRoomNotes}
              onChange={(e) => setNewRoomNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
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
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium"
            >
              Create Room
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
