'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../lib/authContext';
import {
  getHousekeepingBoardData,
  scheduleCleaning,
  assignHousekeeper,
  claimTask,
  startCleaning,
  completeCleaning,
  releaseRoom,
} from '../actions/housekeeping';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import {
  PlusCircle,
  Clock,
  CheckCircle2,
  Play,
  User,
  Check,
  ShieldCheck,
  Hand,
} from 'lucide-react';

export default function HousekeepingPage() {
  const { showToast } = useDialog();
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyTaskId, setBusyTaskId] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [taskRoomId, setTaskRoomId] = useState('');
  const [taskAssignedTo, setTaskAssignedTo] = useState('');
  const [taskNotes, setTaskNotes] = useState('Deep clean before arrival');

  const role = String(user?.role_name || user?.role || '').trim().toLowerCase();
  const isSupervisor = ['admin', 'manager', 'receptionist'].includes(role);
  const isHousekeeper = role === 'housekeeping' || role === 'housekeeper';
  const currentUserId = Number(user?.staff_id || 0);

  async function loadData() {
    try {
      setLoading(true);
      const res = await getHousekeepingBoardData();
      if (res.success && res.data) {
        setTasks(res.data.tasks || []);
        const loadedRooms = res.data.rooms || [];
        setRooms(loadedRooms);
        if (loadedRooms.length > 0 && !taskRoomId) {
          setTaskRoomId(loadedRooms[0].room_id);
        }
        setStaffList(res.data.housekeepers || []);
      } else if (res.error) {
        console.error(res.error);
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

  async function handleClaimTask(taskId) {
    setBusyTaskId(taskId);
    const res = await claimTask({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      showToast({ message: res.error || 'Could not claim task', tone: 'error' });
      return;
    }
    loadData();
  }

  async function handleStartTask(taskId) {
    setBusyTaskId(taskId);
    const res = await startCleaning({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      showToast({ message: res.error || 'Failed to start task', tone: 'error' });
      return;
    }
    loadData();
  }

  async function handleSubmitCleaningDone(taskId) {
    setBusyTaskId(taskId);
    const res = await completeCleaning({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      showToast({ message: res.error || 'Failed to mark cleaning done', tone: 'error' });
      return;
    }
    showToast({ message: 'Cleaning completed! Room is now Available.', tone: 'success' });
    loadData();
  }

  async function handleReleaseRoom(taskId) {
    setBusyTaskId(taskId);
    const res = await releaseRoom({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      showToast({ message: res.error || 'Failed to release room', tone: 'error' });
      return;
    }
    showToast({ message: 'Inspection approved! Room released back to Available status.', tone: 'success' });
    loadData();
  }

  async function handleAssignTask(taskId, staffId) {
    const res = await assignHousekeeper({
      taskId,
      assignedTo: staffId ? Number(staffId) : null,
    });
    if (!res.success) {
      showToast({ message: res.error || 'Failed to assign task', tone: 'error' });
      return;
    }
    loadData();
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    if (!taskRoomId) return;

    const res = await scheduleCleaning({
      roomId: Number(taskRoomId),
      assignedTo: taskAssignedTo ? Number(taskAssignedTo) : null,
      notes: taskNotes,
    });
    if (!res.success) {
      showToast({ message: res.error || 'Failed to create task', tone: 'error' });
      return;
    }
    showToast({ message: 'Housekeeping task scheduled!', tone: 'success' });
    setShowAddModal(false);
    setTaskAssignedTo('');
    loadData();
  }

  const pendingTasks = tasks.filter(
    (t) =>
      t.status === 'pending' &&
      (!isHousekeeper || !t.assigned_to || Number(t.assigned_to) === currentUserId)
  );
  const inProgressTasks = tasks.filter(
    (t) => t.status === 'in_progress' && (!isHousekeeper || Number(t.assigned_to) === currentUserId)
  );
  const inspectionAndDoneTasks = tasks.filter(
    (t) => t.status === 'pending_inspection' || t.status === 'done'
  );

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Housekeeping Service
          </span>
          <h1 className="text-3xl text-[#14213D]">Housekeeping Operations</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            {isHousekeeper
              ? 'Start your assigned room cleanings and mark them done to make the room available.'
              : 'Schedule room cleanings, assign housekeepers, and track completed turnovers.'}
          </p>
        </div>
        {isSupervisor && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Schedule Cleaning Task</span>
          </button>
        )}
      </div>

      {/* Kanban Board Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Pending */}
        <div className="card p-5 flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#9A6B2F]"></span>
              <h2 className="text-lg text-[#14213D]">Pending</h2>
            </div>
            <span className="text-xs bg-[#9A6B2F]/25 text-[#9A6B2F] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {pendingTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {loading ? (
              <div className="text-center py-10 text-[#5C574F] text-xs">Loading tasks...</div>
            ) : pendingTasks.length === 0 ? (
              <div className="text-center py-10 text-[#5C574F] text-xs">All clear. No pending tasks.</div>
            ) : (
              pendingTasks.map((task) => {
                const isAssignedToMe = Number(task.assigned_to) === currentUserId;
                const isUnassigned = !task.assigned_to;

                return (
                  <div
                    key={task.task_id}
                    className="bg-[#9A6B2F]/[0.14] rounded-[12px] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#14213D] font-mono">
                        Room {task.room_number} (Floor {task.floor})
                      </span>
                      <span className="text-[10px] text-[#9A6B2F] bg-[#9A6B2F]/30 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                        <Clock className="w-3 h-3" />
                        {task.minutes_waiting || 0}m wait
                      </span>
                    </div>

                    <p className="text-xs text-[#202322]">{task.notes || 'Cleaning needed'}</p>

                    <div className="pt-2.5 border-t border-[#14213D]/10 flex items-center justify-between gap-2">
                      {isSupervisor ? (
                        <>
                          <select
                            value={task.assigned_to || ''}
                            onChange={(e) => {
                              if (e.target.value) handleAssignTask(task.task_id, e.target.value);
                            }}
                            className="input-coastal text-[11px] px-2.5 py-1.5 flex-1"
                          >
                            {staffList.map((s) => (
                              <option key={s.staff_id} value={s.staff_id}>
                                {s.full_name}
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => handleStartTask(task.task_id)}
                            disabled={busyTaskId === task.task_id}
                            className="btn-primary flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60"
                          >
                            <Play className="w-3 h-3" /> Start
                          </button>
                        </>
                      ) : isUnassigned ? (
                        <>
                          <span className="text-[11px] text-[#9A6B2F] font-medium">
                            Unassigned task
                          </span>
                          <button
                            onClick={() => handleClaimTask(task.task_id)}
                            disabled={busyTaskId === task.task_id}
                            className="btn-secondary flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60"
                          >
                            <Hand className="w-3 h-3 text-[#14213D]" /> Claim Task
                          </button>
                        </>
                      ) : isAssignedToMe ? (
                        <>
                          <span className="text-[11px] text-[#14213D] font-semibold">
                            Assigned to: {task.assigned_to_name || user?.name}
                          </span>
                          <button
                            onClick={() => handleStartTask(task.task_id)}
                            disabled={busyTaskId === task.task_id}
                            className="btn-primary flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60"
                          >
                            <Play className="w-3 h-3" /> Start
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-[#5C574F]">
                          Assigned to: <strong className="text-[#14213D]">{task.assigned_to_name}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Column 2: In Progress */}
        <div className="card p-5 flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9C5BC]"></span>
              <h2 className="text-lg text-[#14213D]">In Progress</h2>
            </div>
            <span className="text-xs bg-[#C9C5BC]/28 text-[#14213D] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {inProgressTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {inProgressTasks.length === 0 ? (
              <div className="text-center py-10 text-[#5C574F] text-xs">No tasks currently in progress.</div>
            ) : (
              inProgressTasks.map((task) => {
                const isAssignedToMe = Number(task.assigned_to) === currentUserId;
                return (
                  <div
                    key={task.task_id}
                    className="bg-[#C9C5BC]/[0.18] rounded-[12px] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#14213D] font-mono">
                        Room {task.room_number} (Floor {task.floor})
                      </span>
                      <span className="text-[10px] text-[#14213D] bg-[#F7F4EE] px-2 py-0.5 rounded-full font-semibold">
                        Cleaning Now
                      </span>
                    </div>

                    <p className="text-xs text-[#202322]">{task.notes}</p>

                    <div className="text-[11px] text-[#5C574F] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#14213D]" />
                      <span>
                        Assigned to:{' '}
                        <strong className="text-[#14213D]">
                          {task.assigned_to_name || 'Unassigned'}
                        </strong>
                      </span>
                    </div>

                    <div className="pt-2.5 border-t border-[#14213D]/10 flex justify-end">
                      {isSupervisor ? (
                        <button
                          onClick={() => handleReleaseRoom(task.task_id)}
                          disabled={busyTaskId === task.task_id}
                          className="flex items-center gap-1.5 bg-[#3F5E4D] hover:bg-[#2F493B] text-white text-xs font-semibold px-4 py-1.5 rounded-full transition disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" /> Mark Done &amp; Release
                        </button>
                      ) : isAssignedToMe ? (
                        <button
                          onClick={() => handleSubmitCleaningDone(task.task_id)}
                          disabled={busyTaskId === task.task_id}
                          className="btn-primary flex items-center gap-1.5 text-xs font-semibold px-4 py-1.5 disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" /> Mark Cleaning Done
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#5C574F] italic">
                          Assigned to {task.assigned_to_name || 'another housekeeper'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Column 3: Completed */}
        <div className="card p-5 flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#14213D]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3F5E4D]"></span>
              <h2 className="text-lg text-[#14213D]">Completed</h2>
            </div>
            <span className="text-xs bg-[#3F5E4D]/20 text-[#3F5E4D] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {inspectionAndDoneTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {inspectionAndDoneTasks.length === 0 ? (
              <div className="text-center py-10 text-[#5C574F] text-xs">
                No completed tasks yet.
              </div>
            ) : (
              inspectionAndDoneTasks.map((task) => {
                const isAwaitingInspection = task.status === 'pending_inspection';
                return (
                  <div
                    key={task.task_id}
                    className={`rounded-[12px] p-4 space-y-2 text-xs ${
                      isAwaitingInspection
                        ? 'bg-[#9A6B2F]/[0.16]'
                        : 'bg-[#3F5E4D]/[0.12] text-[#5C574F]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14213D] font-mono">
                        Room {task.room_number}
                      </span>
                      {isAwaitingInspection ? (
                        <span className="text-[10px] text-[#9A6B2F] bg-[#9A6B2F]/35 px-2 py-0.5 rounded-full font-semibold">
                          Pending Inspection
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#3F5E4D] flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Done · Released
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#202322]">{task.notes}</p>

                    <div className="text-[10px] text-[#5C574F] font-mono">
                      {task.completed_by_name
                        ? `Cleaned by: ${task.completed_by_name}`
                        : `Completed: ${task.completed_at || 'Just now'}`}
                    </div>

                    {isAwaitingInspection && isSupervisor && (
                      <div className="pt-2 border-t border-[#14213D]/10 flex justify-end">
                        <button
                          onClick={() => handleReleaseRoom(task.task_id)}
                          disabled={busyTaskId === task.task_id}
                          className="flex items-center gap-1.5 bg-[#3F5E4D] hover:bg-[#2F493B] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition disabled:opacity-60"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Approve &amp; Release Room
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ADD TASK MODAL (Supervisors Only) */}
      {isSupervisor && (
        <Modal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Schedule Housekeeping Task"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Select Room *</label>
              <select
                required
                value={taskRoomId}
                onChange={(e) => setTaskRoomId(e.target.value)}
                className="w-full input-coastal px-3 py-2"
              >
                {rooms.map((r) => (
                  <option key={r.room_id} value={r.room_id}>
                    Room {r.room_number} - {r.room_type} (Status: {r.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Assign Housekeeper *</label>
              <select
                value={taskAssignedTo}
                onChange={(e) => setTaskAssignedTo(e.target.value)}
                required
                className="w-full input-coastal px-3 py-2"
              >
                <option value="" disabled>Select a housekeeper</option>
                {staffList.map((s) => (
                  <option key={s.staff_id} value={s.staff_id}>
                    {s.full_name} ({s.role_name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-1 font-medium">Task Notes / Instructions *</label>
              <input
                type="text"
                required
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="e.g. Deep clean before VIP arrival, linen change"
                className="w-full input-coastal px-3 py-2"
              />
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
                Schedule Task
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
