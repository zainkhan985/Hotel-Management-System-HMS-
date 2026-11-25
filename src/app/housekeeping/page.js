'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  Sparkles,
  PlusCircle,
  Clock,
  CheckCircle2,
  Play,
  User,
  BedDouble,
  Check
} from 'lucide-react';

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);

  // New task modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [taskRoomId, setTaskRoomId] = useState('');
  const [taskAssignedTo, setTaskAssignedTo] = useState('');
  const [taskNotes, setTaskNotes] = useState('Deep clean before arrival');

  async function loadData() {
    try {
      setLoading(true);
      const [tRes, rRes, sRes] = await Promise.all([
        api.getHousekeepingTasks(),
        api.getRooms(),
        api.getStaff()
      ]);

      if (tRes.success) setTasks(tRes.data);
      if (rRes.success) {
        setRooms(rRes.data);
        if (rRes.data.length > 0 && !taskRoomId) setTaskRoomId(rRes.data[0].room_id);
      }
      if (sRes.success) {
        setStaffList(sRes.data.filter((s) => s.role_name === 'Housekeeping' || s.role_name === 'Admin'));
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

  async function handleStartTask(taskId) {
    try {
      await api.updateHousekeepingTask(taskId, { status: 'in_progress' });
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to start task');
    }
  }

  async function handleCompleteTask(taskId) {
    try {
      await api.updateHousekeepingTask(taskId, { status: 'done' });
      alert('Cleaning task marked completed! Room released back to Available status.');
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to complete task');
    }
  }

  async function handleAssignTask(taskId, staffId) {
    try {
      await api.updateHousekeepingTask(taskId, { assigned_to: staffId ? Number(staffId) : null });
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to assign task');
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    if (!taskRoomId) return;

    try {
      await api.createHousekeepingTask({
        room_id: Number(taskRoomId),
        assigned_to: taskAssignedTo ? Number(taskAssignedTo) : null,
        notes: taskNotes
      });
      alert('Housekeeping task created!');
      setShowAddModal(false);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to create task');
    }
  }

  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress');
  const doneTasks = tasks.filter((t) => t.status === 'done');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Housekeeping Operations</h1>
          <p className="text-sm text-slate-400 mt-1">
            Room cleaning workflows, housekeeper task assignment, and auto-release to available.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Schedule Cleaning Task</span>
        </button>
      </div>

      {/* Kanban Board Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Pending */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
              <h3 className="font-semibold text-white text-sm">Pending</h3>
            </div>
            <span className="text-xs bg-amber-500/15 text-amber-300 font-mono px-2 py-0.5 rounded-full">
              {pendingTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
            {pendingTasks.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">No pending tasks.</div>
            ) : (
              pendingTasks.map((task) => (
                <div
                  key={task.task_id}
                  className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-3.5 space-y-2.5 hover:border-slate-600 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white font-mono">
                      Room {task.room_number} (Floor {task.floor})
                    </span>
                    <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3" />
                      {task.minutes_waiting || 0}m wait
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">{task.notes || 'Cleaning needed'}</p>

                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between gap-2">
                    <select
                      value={task.assigned_to || ''}
                      onChange={(e) => handleAssignTask(task.task_id, e.target.value)}
                      className="bg-slate-900 border border-slate-700 text-slate-300 text-[11px] rounded-lg px-2 py-1 flex-1"
                    >
                      <option value="">Unassigned</option>
                      {staffList.map((s) => (
                        <option key={s.staff_id} value={s.staff_id}>
                          {s.full_name}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => handleStartTask(task.task_id)}
                      className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs px-2.5 py-1 rounded-lg transition"
                    >
                      <Play className="w-3 h-3" /> Start
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 2: In Progress */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-400"></span>
              <h3 className="font-semibold text-white text-sm">In Progress</h3>
            </div>
            <span className="text-xs bg-blue-500/15 text-blue-300 font-mono px-2 py-0.5 rounded-full">
              {inProgressTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
            {inProgressTasks.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">No tasks currently in progress.</div>
            ) : (
              inProgressTasks.map((task) => (
                <div
                  key={task.task_id}
                  className="bg-slate-800/80 border border-blue-500/30 rounded-xl p-3.5 space-y-2.5 hover:border-blue-500 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white font-mono">
                      Room {task.room_number} (Floor {task.floor})
                    </span>
                    <span className="text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded font-medium">
                      Cleaning Now
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">{task.notes}</p>

                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-400" />
                    <span>Assigned to: <strong className="text-white">{task.assigned_to_name || 'Housekeeper'}</strong></span>
                  </div>

                  <div className="pt-2 border-t border-slate-700/60 flex justify-end">
                    <button
                      onClick={() => handleCompleteTask(task.task_id)}
                      className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm transition"
                    >
                      <Check className="w-3.5 h-3.5" /> Mark Done &amp; Release
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 3: Completed */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
              <h3 className="font-semibold text-white text-sm">Completed Cleanings</h3>
            </div>
            <span className="text-xs bg-emerald-500/15 text-emerald-300 font-mono px-2 py-0.5 rounded-full">
              {doneTasks.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
            {doneTasks.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">No completed tasks recorded yet.</div>
            ) : (
              doneTasks.map((task) => (
                <div
                  key={task.task_id}
                  className="bg-slate-800/40 border border-slate-800 rounded-xl p-3.5 space-y-1.5 text-xs text-slate-400 opacity-90"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white font-mono">Room {task.room_number}</span>
                    <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Done
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{task.notes}</p>
                  <div className="text-[10px] text-slate-500 font-mono pt-1">
                    Completed: {task.completed_at || 'Just now'}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ADD TASK MODAL */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Schedule Housekeeping Task"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
          <div>
            <label className="text-slate-400 block mb-1 font-medium">Select Room *</label>
            <select
              required
              value={taskRoomId}
              onChange={(e) => setTaskRoomId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {rooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  Room {r.room_number} - {r.room_type} (Status: {r.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Assign Housekeeper</label>
            <select
              value={taskAssignedTo}
              onChange={(e) => setTaskAssignedTo(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="">-- Unassigned (Task Pool) --</option>
              {staffList.map((s) => (
                <option key={s.staff_id} value={s.staff_id}>
                  {s.full_name} ({s.role_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Task Notes / Instructions *</label>
            <input
              type="text"
              required
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              placeholder="e.g. Deep clean before VIP arrival, linen change"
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
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-xl transition"
            >
              Schedule Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
