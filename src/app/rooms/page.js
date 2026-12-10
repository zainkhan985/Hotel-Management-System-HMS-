'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../lib/authContext';
import {
  getRoomsBoardData,
  updateRoomStatus,
  createNewRoom,
} from '../actions/rooms';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { PlusCircle, Wrench } from 'lucide-react';

export default function RoomsPage() {
  const { user } = useAuth();
  const currentRole = String(user?.role_name || user?.role || '').trim().toLowerCase();
  const isHousekeeper = currentRole === 'housekeeping' || currentRole === 'housekeeper';
  const canCreateRoom = ['admin', 'manager'].includes(currentRole);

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
  const [statusError, setStatusError] = useState('');

  // New room fields
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState(1);
  const [newRoomTypeId, setNewRoomTypeId] = useState('');
  const [newRoomNotes, setNewRoomNotes] = useState('');

  async function loadRooms() {
    try {
      setLoading(true);
      const res = await getRoomsBoardData({
        status: statusFilter,
        floor: floorFilter,
      });
      if (res.success && res.data) {
        const uniqueRooms = Array.from(
          new Map((res.data.rooms || []).map((room) => [room.room_id, room])).values()
        );
        setRooms(uniqueRooms);
        setCounts(res.data.counts || {});
        const types = res.data.roomTypes || [];
        setRoomTypes(types);
        if (types.length > 0 && !newRoomTypeId) {
          setNewRoomTypeId(types[0].room_type_id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRooms();
  }, [statusFilter, floorFilter]);

  async function handleStatusUpdate(e) {
    e.preventDefault();
    if (!selectedRoom) return;

    const targetStatus = isHousekeeper ? 'maintenance' : newStatus;

    if (!isHousekeeper && selectedRoom.status === 'occupied' && targetStatus === 'available') {
      const msg = `Cannot mark Room ${selectedRoom.room_number} as Available while a guest is checked in. Complete Check-Out first.`;
      setStatusError(msg);
      return;
    }

    try {
      setStatusError('');
      const res = await updateRoomStatus({
        roomId: selectedRoom.room_id,
        status: targetStatus,
        notes: statusNote,
      });
      if (!res.success) {
        setStatusError(res.error || 'Status update failed');
        return;
      }
      alert(
        isHousekeeper
          ? `Maintenance issue reported for Room ${selectedRoom.room_number}.`
          : `Room ${selectedRoom.room_number} status updated to ${targetStatus}.`
      );
      setShowStatusModal(false);
      loadRooms();
    } catch (err) {
      setStatusError(err.message || 'Status update failed');
    }
  }

  async function handleAddRoom(e) {
    e.preventDefault();
    try {
      const res = await createNewRoom({
        roomNumber: newRoomNumber,
        floor: Number(newRoomFloor),
        roomTypeId: Number(newRoomTypeId),
        notes: newRoomNotes,
      });
      if (!res.success) {
        alert(res.error || 'Failed to add room');
        return;
      }
      alert(`Room ${newRoomNumber} created successfully!`);
      setShowAddModal(false);
      setNewRoomNumber('');
      setNewRoomNotes('');
      loadRooms();
    } catch (err) {
      alert(err.message || 'Failed to add room');
    }
  }

  // Group rooms by floor (empty floors never appear)
  const floorMap = {};
  rooms.forEach((r) => {
    const f = r.floor || 'G';
    if (!floorMap[f]) floorMap[f] = [];
    floorMap[f].push(r);
  });
  const sortedFloors = Object.keys(floorMap).sort((a, b) => Number(a) - Number(b));

  const totalRoomsCount =
    counts.total !== undefined
      ? Number(counts.total)
      : Number(counts.available || 0) +
        Number(counts.occupied || 0) +
        Number(counts.cleaning || 0) +
        Number(counts.maintenance || 0);

  const actionableRoomsCount =
    counts.actionable !== undefined
      ? Number(counts.actionable)
      : Number(counts.cleaning || 0) + Number(counts.maintenance || 0);

  const filterTabs = isHousekeeper
    ? [
        { label: 'All Actionable', value: '', count: actionableRoomsCount },
        { label: 'Needs Cleaning', value: 'cleaning', count: counts.cleaning || 0, dot: 'bg-[#E9B949]' },
        { label: 'Maintenance', value: 'maintenance', count: counts.maintenance || 0, dot: 'bg-[#6F7C82]' },
      ]
    : [
        { label: 'All Rooms', value: '', count: totalRoomsCount },
        { label: 'Available', value: 'available', count: counts.available || 0, dot: 'bg-[#5FA392]' },
        { label: 'Occupied', value: 'occupied', count: counts.occupied || 0, dot: 'bg-[#E07A5F]' },
        { label: 'Cleaning', value: 'cleaning', count: counts.cleaning || 0, dot: 'bg-[#E9B949]' },
        { label: 'Maintenance', value: 'maintenance', count: counts.maintenance || 0, dot: 'bg-[#6F7C82]' },
      ];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            {isHousekeeper ? 'Housekeeping Floor Queue' : 'Property Inventory'}
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Rooms &amp; Floor Plan</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            {isHousekeeper
              ? 'Rooms requiring cleaning or maintenance, bed configurations for linen prep, and issue reporting.'
              : 'Visual room map, occupancy statuses, housekeeping status, and maintenance controls.'}
          </p>
        </div>
        {canCreateRoom && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Room</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
          {filterTabs.map((item) => (
            <button
              key={item.value}
              onClick={() => setStatusFilter(item.value)}
              className={`px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-2 transition whitespace-nowrap ${
                statusFilter === item.value
                  ? 'bg-[#1F4E5F] text-white font-semibold'
                  : 'bg-[#F4EFE6] text-[#6F7C82] hover:text-[#22313A] hover:bg-[#EAE3D6]'
              }`}
            >
              {item.dot && <span className={`w-2 h-2 rounded-full ${item.dot}`}></span>}
              <span>{item.label}</span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                  statusFilter === item.value
                    ? 'bg-white/15 text-white'
                    : 'bg-[#FBF8F3] text-[#1F4E5F]'
                }`}
              >
                {item.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-[#6F7C82]">
          <span>Filter Floor:</span>
          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            className="input-coastal px-3.5 py-2 text-xs"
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
        <div className="py-16 text-center text-[#6F7C82] text-sm">
          Loading rooms and floors...
        </div>
      ) : sortedFloors.length === 0 ? (
        <div className="card py-14 text-center text-[#6F7C82] text-sm">
          {isHousekeeper
            ? 'No rooms currently require cleaning or maintenance.'
            : 'No rooms match the current filters.'}
        </div>
      ) : (
        <div className="space-y-8">
          {sortedFloors.map((floorNum) => {
            const floorRooms = floorMap[floorNum];
            const roomCountLabel = floorRooms.length === 1 ? '1 Room' : `${floorRooms.length} Rooms`;

            return (
              <div key={floorNum} className="space-y-4">
                <div className="flex items-center gap-3 pb-2 border-b border-[#1F4E5F]/10">
                  <h2 className="text-xl text-[#1F4E5F]">Floor {floorNum}</h2>
                  <span className="text-xs font-mono text-[#6F7C82] bg-[#FBF8F3] px-2.5 py-0.5 rounded-full">
                    {roomCountLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                  {floorRooms.map((room) => {
                    const isAvailable = room.status === 'available';
                    const isOccupied = room.status === 'occupied';
                    const isCleaning = room.status === 'cleaning';

                    const tintStrip = isAvailable
                      ? 'bg-[#5FA392]/15'
                      : isOccupied
                      ? 'bg-[#E07A5F]/15'
                      : isCleaning
                      ? 'bg-[#E9B949]/22'
                      : 'bg-[#6F7C82]/14';

                    return (
                      <div
                        key={room.room_id}
                        className="card p-5 transition-all relative flex flex-col justify-between"
                      >
                        <div>
                          <div className={`-mx-5 -mt-5 px-5 py-3.5 mb-4 rounded-t-[14px] flex items-start justify-between ${tintStrip}`}>
                            <div>
                              <span className="text-xl font-bold text-[#1F4E5F] font-mono block leading-none">
                                {room.room_number}
                              </span>
                              <span className="text-xs text-[#6F7C82] font-medium block mt-1">
                                {room.room_type}
                              </span>
                            </div>
                            <StatusBadge status={room.status} />
                          </div>

                          <div className="space-y-1.5 text-xs text-[#22313A]">
                            {!isHousekeeper && (
                              <>
                                <div className="text-[#6F7C82] flex items-center justify-between">
                                  <span>Base Rate:</span>
                                  <span className="font-mono text-[#1F4E5F] font-semibold">
                                    PKR {Number(room.base_price || 0).toLocaleString()}
                                  </span>
                                </div>
                                <div className="text-[#6F7C82] flex items-center justify-between">
                                  <span>Capacity:</span>
                                  <span>{room.max_adults} Adults, {room.max_children} Kids</span>
                                </div>
                              </>
                            )}

                            {!isHousekeeper && isOccupied && room.current_guest && (
                              <div className="mt-3 p-3 bg-[#E07A5F]/12 rounded-[10px] text-[11px]">
                                <span className="text-[#8F3B26] font-semibold block">{room.current_guest}</span>
                                <span className="text-[#6F7C82] block mt-0.5">Dep: {room.expected_check_out || 'N/A'}</span>
                              </div>
                            )}

                            {room.notes && (
                              <div className="mt-2.5 text-[11px] text-[#6F7C82] italic surface-subtle p-2.5">
                                &ldquo;{room.notes}&rdquo;
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#1F4E5F]/10 flex items-center justify-between">
                          <span className="text-[10px] text-[#6F7C82] uppercase tracking-wider">{room.bed_type}</span>

                          {isHousekeeper ? (
                            isCleaning ? (
                              <button
                                onClick={() => {
                                  setSelectedRoom(room);
                                  setStatusError('');
                                  setNewStatus('maintenance');
                                  setStatusNote('');
                                  setShowStatusModal(true);
                                }}
                                className="inline-flex items-center gap-1 text-xs text-[#E07A5F] hover:text-[#CC674C] font-semibold"
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>Report Maintenance</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#6F7C82] font-medium">
                                Maintenance Flagged
                              </span>
                            )
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedRoom(room);
                                setStatusError('');
                                setNewStatus(
                                  room.status === 'occupied'
                                    ? 'cleaning'
                                    : room.status === 'maintenance'
                                    ? 'available'
                                    : 'maintenance'
                                );
                                setStatusNote(room.notes || '');
                                setShowStatusModal(true);
                              }}
                              className="text-xs text-[#E07A5F] hover:text-[#CC674C] font-semibold"
                            >
                              Change Status
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* UPDATE STATUS / REPORT MAINTENANCE MODAL */}
      <Modal
        isOpen={showStatusModal}
        onClose={() => {
          setShowStatusModal(false);
          setStatusError('');
        }}
        title={
          selectedRoom
            ? isHousekeeper
              ? `Report Maintenance — Room ${selectedRoom.room_number}`
              : `Update Room ${selectedRoom.room_number}`
            : 'Room Status'
        }
        maxWidth="max-w-md"
      >
        {selectedRoom && (
          <form onSubmit={handleStatusUpdate} className="space-y-4 text-xs">
            <div>
              <span className="text-[#6F7C82] block mb-1">Current Status</span>
              <div className="p-3 surface-subtle text-[#1F4E5F] font-semibold capitalize">
                {selectedRoom.status}
              </div>
            </div>

            {isHousekeeper ? (
              <div className="p-3 bg-[#E9B949]/22 rounded-[10px] text-[#73530B] text-[11px]">
                Flagging this room moves it to <strong>Maintenance</strong> so front desk blocks new check-ins until repaired.
              </div>
            ) : (
              <>
                {selectedRoom.status === 'occupied' && (
                  <div className="p-3 bg-[#E9B949]/22 rounded-[10px] text-[#73530B] text-[11px]">
                    This room is currently occupied. Complete Check-Out before marking it Available.
                  </div>
                )}

                <div>
                  <label className="text-[#6F7C82] block mb-1 font-medium">New Room Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => {
                      setNewStatus(e.target.value);
                      setStatusError('');
                    }}
                    className="w-full input-coastal px-3 py-2"
                  >
                    <option value="available" disabled={selectedRoom.status === 'occupied'}>
                      Available {selectedRoom.status === 'occupied' ? '(Occupied - Check Out First)' : ''}
                    </option>
                    <option value="maintenance">Maintenance (Block Room)</option>
                    <option value="cleaning">Cleaning</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">
                {isHousekeeper ? 'Maintenance Issue Description *' : 'Status Notes / Reason'}
              </label>
              <input
                type="text"
                required={isHousekeeper}
                placeholder="e.g. AC leak, broken lock, plumbing check"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            {statusError && (
              <div className="p-3 bg-[#E07A5F]/15 rounded-[10px] text-[#8F3B26] text-[11px]">
                {statusError}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
              <button
                type="button"
                onClick={() => {
                  setShowStatusModal(false);
                  setStatusError('');
                }}
                className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary px-5 py-2 font-semibold"
              >
                {isHousekeeper ? 'Submit Maintenance Report' : 'Save Room Status'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ADD ROOM MODAL (Admin / Manager Only) */}
      {canCreateRoom && (
        <Modal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Add New Room to Hotel"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAddRoom} className="space-y-4 text-xs">
            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Room Number *</label>
              <input
                type="text"
                required
                placeholder="e.g. 502"
                value={newRoomNumber}
                onChange={(e) => setNewRoomNumber(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Floor Number</label>
              <input
                type="number"
                min="1"
                max="20"
                required
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Room Type</label>
              <select
                value={newRoomTypeId}
                onChange={(e) => setNewRoomTypeId(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                {roomTypes.map((t) => (
                  <option key={t.room_type_id} value={t.room_type_id}>
                    {t.name} (PKR {Number(t.base_price).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-1 font-medium">Notes (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Corner room, ocean view"
                value={newRoomNotes}
                onChange={(e) => setNewRoomNotes(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              />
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
                className="btn-primary px-5 py-2 font-semibold"
              >
                Create Room
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
