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
      alert(res.error || 'Could not claim task');
      return;
    }
    loadData();
  }

  async function handleStartTask(taskId) {
    setBusyTaskId(taskId);
    const res = await startCleaning({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      alert(res.error || 'Failed to start task');
      return;
    }
    loadData();
  }

  async function handleSubmitCleaningDone(taskId) {
    setBusyTaskId(taskId);
    const res = await completeCleaning({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      alert(res.error || 'Failed to mark cleaning done');
      return;
    }
    alert('Cleaning submitted for front desk inspection. Room remains in Cleaning status until approved.');
    loadData();
  }

  async function handleReleaseRoom(taskId) {
    setBusyTaskId(taskId);
    const res = await releaseRoom({ taskId });
    setBusyTaskId(null);
    if (!res.success) {
      alert(res.error || 'Failed to release room');
      return;
    }
    alert('Inspection approved! Room released back to Available status.');
    loadData();
  }

  async function handleAssignTask(taskId, staffId) {
    const res = await assignHousekeeper({
      taskId,
      assignedTo: staffId ? Number(staffId) : null,
    });
    if (!res.success) {
      alert(res.error || 'Failed to assign task');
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
      alert(res.error || 'Failed to create task');
      return;
    }
    alert('Housekeeping task scheduled!');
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            Housekeeping Service
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Housekeeping Operations</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            {isHousekeeper
              ? 'Claim or start your assigned room cleanings and submit them for front-desk inspection.'
              : 'Schedule room cleanings, assign housekeepers, and approve inspections to release rooms.'}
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
          <div className="flex items-center justify-between pb-3 border-b border-[#1F4E5F]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E9B949]"></span>
              <h2 className="text-lg text-[#1F4E5F]">Pending</h2>
            </div>
            <span className="text-xs bg-[#E9B949]/25 text-[#73530B] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {pendingTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {loading ? (
              <div className="text-center py-10 text-[#6F7C82] text-xs">Loading tasks...</div>
            ) : pendingTasks.length === 0 ? (
              <div className="text-center py-10 text-[#6F7C82] text-xs">All clear. No pending tasks.</div>
            ) : (
              pendingTasks.map((task) => {
                const isAssignedToMe = Number(task.assigned_to) === currentUserId;
                const isUnassigned = !task.assigned_to;

                return (
                  <div
                    key={task.task_id}
                    className="bg-[#E9B949]/[0.14] rounded-[12px] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#1F4E5F] font-mono">
                        Room {task.room_number} (Floor {task.floor})
                      </span>
                      <span className="text-[10px] text-[#73530B] bg-[#E9B949]/30 px-2 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                        <Clock className="w-3 h-3" />
                        {task.minutes_waiting || 0}m wait
                      </span>
                    </div>

                    <p className="text-xs text-[#22313A]">{task.notes || 'Cleaning needed'}</p>

                    <div className="pt-2.5 border-t border-[#1F4E5F]/10 flex items-center justify-between gap-2">
                      {isSupervisor ? (
                        <>
                          <select
                            value={task.assigned_to || ''}
                            onChange={(e) => handleAssignTask(task.task_id, e.target.value)}
                            className="input-coastal text-[11px] px-2.5 py-1.5 flex-1"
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
                            disabled={busyTaskId === task.task_id}
                            className="btn-primary flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60"
                          >
                            <Play className="w-3 h-3" /> Start
                          </button>
                        </>
                      ) : isUnassigned ? (
                        <>
                          <span className="text-[11px] text-[#73530B] font-medium">
                            Unassigned task
                          </span>
                          <button
                            onClick={() => handleClaimTask(task.task_id)}
                            disabled={busyTaskId === task.task_id}
                            className="btn-secondary flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60"
                          >
                            <Hand className="w-3 h-3 text-[#1F4E5F]" /> Claim Task
                          </button>
                        </>
                      ) : isAssignedToMe ? (
                        <>
                          <span className="text-[11px] text-[#1F4E5F] font-semibold">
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
                        <span className="text-[11px] text-[#6F7C82]">
                          Assigned to: <strong className="text-[#1F4E5F]">{task.assigned_to_name}</strong>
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
          <div className="flex items-center justify-between pb-3 border-b border-[#1F4E5F]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#8FBFB0]"></span>
              <h2 className="text-lg text-[#1F4E5F]">In Progress</h2>
            </div>
            <span className="text-xs bg-[#8FBFB0]/28 text-[#1F4E5F] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {inProgressTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {inProgressTasks.length === 0 ? (
              <div className="text-center py-10 text-[#6F7C82] text-xs">No tasks currently in progress.</div>
            ) : (
              inProgressTasks.map((task) => {
                const isAssignedToMe = Number(task.assigned_to) === currentUserId;
                return (
                  <div
                    key={task.task_id}
                    className="bg-[#8FBFB0]/[0.18] rounded-[12px] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#1F4E5F] font-mono">
                        Room {task.room_number} (Floor {task.floor})
                      </span>
                      <span className="text-[10px] text-[#1F4E5F] bg-[#FBF8F3] px-2 py-0.5 rounded-full font-semibold">
                        Cleaning Now
                      </span>
                    </div>

                    <p className="text-xs text-[#22313A]">{task.notes}</p>

                    <div className="text-[11px] text-[#6F7C82] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#1F4E5F]" />
                      <span>
                        Assigned to:{' '}
                        <strong className="text-[#1F4E5F]">
                          {task.assigned_to_name || 'Unassigned'}
                        </strong>
                      </span>
                    </div>

                    <div className="pt-2.5 border-t border-[#1F4E5F]/10 flex justify-end">
                      {isSupervisor ? (
                        <button
                          onClick={() => handleReleaseRoom(task.task_id)}
                          disabled={busyTaskId === task.task_id}
                          className="flex items-center gap-1.5 bg-[#5FA392] hover:bg-[#4E8D7D] text-white text-xs font-semibold px-4 py-1.5 rounded-full transition disabled:opacity-60"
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
                        <span className="text-[11px] text-[#6F7C82] italic">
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

        {/* Column 3: Pending Inspection & Completed */}
        <div className="card p-5 flex flex-col space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1F4E5F]/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#5FA392]"></span>
              <h2 className="text-lg text-[#1F4E5F]">Inspection &amp; Completed</h2>
            </div>
            <span className="text-xs bg-[#5FA392]/20 text-[#1E4D42] font-mono font-semibold px-2.5 py-0.5 rounded-full">
              {inspectionAndDoneTasks.length}
            </span>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[70vh]">
            {inspectionAndDoneTasks.length === 0 ? (
              <div className="text-center py-10 text-[#6F7C82] text-xs">
                No tasks awaiting inspection or completed yet.
              </div>
            ) : (
              inspectionAndDoneTasks.map((task) => {
                const isAwaitingInspection = task.status === 'pending_inspection';
                return (
                  <div
                    key={task.task_id}
                    className={`rounded-[12px] p-4 space-y-2 text-xs ${
                      isAwaitingInspection
                        ? 'bg-[#E9B949]/[0.16]'
                        : 'bg-[#5FA392]/[0.12] text-[#6F7C82]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1F4E5F] font-mono">
                        Room {task.room_number}
                      </span>
                      {isAwaitingInspection ? (
                        <span className="text-[10px] text-[#73530B] bg-[#E9B949]/35 px-2 py-0.5 rounded-full font-semibold">
                          Pending Inspection
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#1E4D42] flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Done · Released
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#22313A]">{task.notes}</p>

                    <div className="text-[10px] text-[#6F7C82] font-mono">
                      {task.completed_by_name
                        ? `Cleaned by: ${task.completed_by_name}`
                        : `Completed: ${task.completed_at || 'Just now'}`}
                    </div>

                    {isAwaitingInspection && isSupervisor && (
                      <div className="pt-2 border-t border-[#1F4E5F]/10 flex justify-end">
                        <button
                          onClick={() => handleReleaseRoom(task.task_id)}
                          disabled={busyTaskId === task.task_id}
                          className="flex items-center gap-1.5 bg-[#5FA392] hover:bg-[#4E8D7D] text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition disabled:opacity-60"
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
              <label className="text-[#6F7C82] block mb-1 font-medium">Select Room *</label>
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
              <label className="text-[#6F7C82] block mb-1 font-medium">Assign Housekeeper</label>
              <select
                value={taskAssignedTo}
                onChange={(e) => setTaskAssignedTo(e.target.value)}
                className="w-full input-coastal px-3 py-2"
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
              <label className="text-[#6F7C82] block mb-1 font-medium">Task Notes / Instructions *</label>
              <input
                type="text"
                required
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="e.g. Deep clean before VIP arrival, linen change"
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
