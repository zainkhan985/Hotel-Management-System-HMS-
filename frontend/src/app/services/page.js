'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { useDialog } from '../../components/DialogProvider';
import {
  Utensils,
  PlusCircle,
  Clock,
  Coffee,
  Sparkles,
  Car,
  Shirt,
  Wine,
  HelpCircle
} from 'lucide-react';

export default function ServicesPage() {
  const { showToast, showPrompt } = useDialog();
  const [services, setServices] = useState([]);
  const [queue, setQueue] = useState([]);
  const [inHouseStays, setInHouseStays] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedStayId, setSelectedStayId] = useState('');
  const [orderTray, setOrderTray] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [queueStatusFilter, setQueueStatusFilter] = useState('');

  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('restaurant');
  const [newServicePrice, setNewServicePrice] = useState('');

  async function loadData(statusFilterOverride = queueStatusFilter) {
    try {
      setLoading(true);
      const [sRes, qRes, ihRes] = await Promise.all([
        api.getServices(),
        api.getServiceQueue(statusFilterOverride),
        api.getInHouseStays()
      ]);

      if (sRes.success) setServices(sRes.data);
      if (qRes.success) setQueue(qRes.data);
      if (ihRes.success) {
        setInHouseStays(ihRes.data);
        if (ihRes.data.length > 0 && !selectedStayId) {
          const urlStayId =
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search).get('stayId')
              : null;
          const matched = urlStayId
            ? ihRes.data.find((s) => String(s.stay_id) === String(urlStayId))
            : null;
          setSelectedStayId(matched ? matched.stay_id : ihRes.data[0].stay_id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [queueStatusFilter]);

  function addToTray(svc) {
    setOrderTray((prev) => {
      const idx = prev.findIndex((x) => Number(x.service_id) === Number(svc.service_id));
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + 1 } : x));
      }
      return [
        ...prev,
        {
          service_id: svc.service_id,
          name: svc.name,
          category: svc.category,
          price: Number(svc.price),
          quantity: 1
        }
      ];
    });
  }

  function updateTrayQty(serviceId, qty) {
    const parsed = Number(qty);
    if (parsed <= 0) {
      setOrderTray((prev) => prev.filter((x) => Number(x.service_id) !== Number(serviceId)));
      return;
    }
    setOrderTray((prev) =>
      prev.map((x) => (Number(x.service_id) === Number(serviceId) ? { ...x, quantity: parsed } : x))
    );
  }

  function removeFromTray(serviceId) {
    setOrderTray((prev) => prev.filter((x) => Number(x.service_id) !== Number(serviceId)));
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!selectedStayId || orderTray.length === 0) {
      showToast({
        message: 'Please select an in-house room and add at least one service item to the order tray',
        tone: 'warning',
      });
      return;
    }

    try {
      const res = await api.placeOrder({
        stay_id: Number(selectedStayId),
        items: orderTray.map((item) => ({
          service_id: Number(item.service_id),
          quantity: Number(item.quantity)
        }))
      });
      if (res.success) {
        const count = res.orders?.length || orderTray.length;
        showToast({
          message: `${count} service order(s) placed successfully! Added to service queue.`,
          tone: 'success',
        });
        setOrderTray([]);
        loadData();
      }
    } catch (err) {
      showToast({ message: err.message || 'Failed to place order', tone: 'error' });
    }
  }

  async function handleUpdateStatus(orderId, newStatus) {
    let cancelReason;
    if (newStatus === 'cancelled') {
      const input = await showPrompt({
        title: 'Cancel Service Order',
        message: 'Reason for cancelling this undelivered order:',
        defaultValue: 'Guest cancelled before delivery',
        confirmLabel: 'Cancel Order',
      });
      if (input === null) return;
      cancelReason = input.trim() || 'Cancelled before delivery';
    }
    try {
      await api.updateOrderStatus(orderId, newStatus, undefined, cancelReason);
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Status update failed', tone: 'error' });
    }
  }

  async function handleAddService(e) {
    e.preventDefault();
    try {
      await api.createService({
        name: newServiceName,
        category: newServiceCategory,
        price: Number(newServicePrice)
      });
      showToast({ message: 'Service catalog updated!', tone: 'success' });
      setShowAddServiceModal(false);
      setNewServiceName('');
      setNewServicePrice('');
      loadData();
    } catch (err) {
      showToast({ message: err.message || 'Failed to add service', tone: 'error' });
    }
  }

  const filteredServices = categoryFilter
    ? services.filter((s) => s.category === categoryFilter)
    : services;

  const categoryIcons = {
    restaurant: Coffee,
    laundry: Shirt,
    spa: Sparkles,
    transport: Car,
    minibar: Wine,
    other: HelpCircle
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#14213D]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#14213D] font-semibold block mb-1">
            Concierge &amp; Dining
          </span>
          <h1 className="text-3xl text-[#14213D]">Room Services &amp; POS Orders</h1>
          <p className="text-sm text-[#5C574F] mt-1">
            Dispatch meals, laundry, spa services, and transport to in-house guests with rate snapshots.
          </p>
        </div>
        <button
          onClick={() => setShowAddServiceModal(true)}
          className="btn-secondary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4 text-[#8C3B2B]" />
          <span>Add Catalog Service</span>
        </button>
      </div>

      {/* POS Order Placement Station */}
      <div className="card p-6 lg:p-7 space-y-5">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#14213D]/10">
          <div className="flex items-center gap-2.5 text-[#14213D]">
            <Utensils className="w-4 h-4 text-[#8C3B2B]" />
            <h2 className="text-xl text-[#14213D]">Order Station for In-House Guest</h2>
          </div>
          <span className="text-xs text-[#5C574F] font-mono bg-[#EEECE6] px-3 py-1 rounded-full">
            {inHouseStays.length} Occupied Room(s) Active
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#5C574F] text-xs">Loading active stays and catalog...</div>
        ) : inHouseStays.length === 0 ? (
          <div className="p-8 text-center text-[#5C574F] text-xs">
            No in-house guests are currently checked in. Orders can only be billed to active stays.
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="space-y-5 text-xs">
            <div>
              <label className="text-[#5C574F] block mb-1.5 font-medium">1. Select In-House Guest Room</label>
              <select
                value={selectedStayId}
                onChange={(e) => setSelectedStayId(e.target.value)}
                className="w-full input-coastal px-3.5 py-2.5 text-xs"
                required
              >
                {inHouseStays.map((s) => (
                  <option key={s.stay_id} value={s.stay_id}>
                    Room {s.room_number} - {s.guest_name} ({s.room_type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-2 font-medium">2. Choose Category</label>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { label: 'All Services', val: '' },
                  { label: 'Restaurant & Meals', val: 'restaurant' },
                  { label: 'Laundry', val: 'laundry' },
                  { label: 'Spa & Wellness', val: 'spa' },
                  { label: 'Transport', val: 'transport' },
                  { label: 'Mini-Bar', val: 'minibar' },
                  { label: 'Other', val: 'other' }
                ].map((c) => (
                  <button
                    key={c.val}
                    type="button"
                    onClick={() => setCategoryFilter(c.val)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                      categoryFilter === c.val
                        ? 'bg-[#14213D] text-white font-semibold'
                        : 'bg-[#EEECE6] text-[#5C574F] hover:text-[#202322]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[#5C574F] block mb-2 font-medium">3. Click Services to Add to Order Tray (Multiple Allowed)</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 max-h-60 overflow-y-auto p-1">
                {filteredServices.map((svc) => {
                  const inTray = orderTray.find((x) => Number(x.service_id) === Number(svc.service_id));
                  const Icon = categoryIcons[svc.category] || HelpCircle;

                  return (
                    <button
                      key={svc.service_id}
                      type="button"
                      onClick={() => addToTray(svc)}
                      className={`p-3.5 rounded-[12px] text-left transition flex flex-col justify-between ${
                        inTray
                          ? 'bg-[#C9C5BC]/30 ring-2 ring-[#14213D] text-[#14213D]'
                          : 'bg-[#EEECE6] hover:bg-[#EAE3D6] text-[#202322]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className="w-4 h-4 text-[#8C3B2B]" />
                        <span className="text-[10px] uppercase font-mono text-[#5C574F]">
                          {inTray ? `×${inTray.quantity} in tray` : svc.category}
                        </span>
                      </div>
                      <div className="mt-2.5 font-semibold text-[#14213D] text-xs">{svc.name}</div>
                      <div className="mt-1 font-mono text-[#3F5E4D] font-semibold">
                        PKR {Number(svc.price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {orderTray.length > 0 && (
              <div className="bg-[#EEECE6] rounded-[12px] p-4 space-y-2.5 border border-[#14213D]/15">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#14213D]">Order Tray ({orderTray.length} item(s))</span>
                  <button
                    type="button"
                    onClick={() => setOrderTray([])}
                    className="text-[11px] text-[#8C3B2B] hover:underline"
                  >
                    Clear Tray
                  </button>
                </div>
                <div className="divide-y divide-[#14213D]/10">
                  {orderTray.map((item) => (
                    <div key={item.service_id} className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-[#202322]">{item.name}</span>
                        <span className="ml-2 text-[11px] font-mono text-[#5C574F]">
                          @ PKR {item.price.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={item.quantity}
                          onChange={(e) => updateTrayQty(item.service_id, e.target.value)}
                          className="w-16 input-coastal px-2 py-1 text-center font-bold"
                        />
                        <span className="font-mono font-semibold text-[#14213D] w-24 text-right">
                          PKR {(item.price * item.quantity).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromTray(item.service_id)}
                          className="text-[11px] text-[#8C3B2B] px-2 py-1 hover:bg-[#8C3B2B]/15 rounded"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-[#14213D]/10">
              <div className="text-[#5C574F] font-mono">
                Tray Total:{' '}
                <strong className="text-[#14213D]">
                  PKR {orderTray.reduce((s, it) => s + it.price * it.quantity, 0).toLocaleString()}
                </strong>
              </div>

              <button
                type="submit"
                disabled={orderTray.length === 0}
                className="btn-primary disabled:opacity-50 font-semibold px-6 py-2.5 text-xs"
              >
                Send {orderTray.length > 0 ? `${orderTray.length} ` : ''}Order(s) to Kitchen / Desk
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Live Service Orders Queue */}
      <div className="card overflow-hidden">
        <div className="p-5 bg-[#EFEAE0]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#9A6B2F]" />
            <h2 className="text-lg text-[#14213D]">Service Orders Queue &amp; Audit Log</h2>
            <span className="text-xs bg-[#9A6B2F]/25 text-[#9A6B2F] px-2.5 py-0.5 rounded-full font-mono font-semibold">
              {queue.length}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {['', 'ordered', 'preparing', 'delivered', 'cancelled'].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setQueueStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                  queueStatusFilter === st
                    ? 'bg-[#14213D] text-white'
                    : 'bg-[#F7F4EE] text-[#5C574F] hover:text-[#202322]'
                }`}
              >
                {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202322]">
            <thead className="bg-[#EFEAE0] text-[#5C574F] font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-5">Room</th>
                <th className="py-3.5 px-5">Item &amp; Category</th>
                <th className="py-3.5 px-5 text-center">Qty</th>
                <th className="py-3.5 px-5 text-right">Price Snapshot</th>
                <th className="py-3.5 px-5 text-right">Line Total</th>
                <th className="py-3.5 px-5">Ordered At</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#14213D]/10">
              {queue.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#5C574F]">
                    All caught up. No active service orders in queue.
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.order_id} className="hover:bg-[#EEECE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#14213D]">
                      Room {item.room_number}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#202322]">{item.service_name}</div>
                      <div className="text-[10px] text-[#5C574F] uppercase">{item.category}</div>
                    </td>
                    <td className="py-3.5 px-5 text-center font-bold text-[#14213D]">
                      {item.quantity}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#5C574F]">
                      PKR {Number(item.unit_price).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-[#14213D]">
                      PKR {Number(item.line_total).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#5C574F] text-[11px]">
                      {item.ordered_at}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {!item.is_billed && !item.is_checked_out && (item.status === 'ordered' || item.status === 'preparing') && (
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'delivered')}
                            className="text-xs bg-[#3F5E4D]/20 hover:bg-[#3F5E4D]/30 text-[#3F5E4D] px-3 py-1 rounded-full font-semibold transition"
                          >
                            Mark Delivered
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'cancelled')}
                            className="text-xs bg-[#8C3B2B]/20 hover:bg-[#8C3B2B]/30 text-[#8C3B2B] px-3 py-1 rounded-full font-semibold transition"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {item.status === 'delivered' && (
                        <span className="text-[11px] text-[#3F5E4D] font-semibold">Delivered · Billed to Stay</span>
                      )}
                      {item.status === 'cancelled' && (
                        <span className="text-[11px] text-[#8C3B2B]" title={item.cancel_reason || ''}>
                          Cancelled{item.cancel_reason ? `: ${item.cancel_reason}` : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD SERVICE MODAL */}
      <Modal
        isOpen={showAddServiceModal}
        onClose={() => setShowAddServiceModal(false)}
        title="Add New Service to Catalog"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddService} className="space-y-4 text-xs">
          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Service Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Continental Breakfast, Airport Drop"
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            />
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Category</label>
            <select
              value={newServiceCategory}
              onChange={(e) => setNewServiceCategory(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            >
              <option value="restaurant">Restaurant</option>
              <option value="laundry">Laundry</option>
              <option value="spa">Spa</option>
              <option value="transport">Transport</option>
              <option value="minibar">Minibar</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="text-[#5C574F] block mb-1 font-medium">Price (PKR) *</label>
            <input
              type="number"
              min="0"
              required
              placeholder="e.g. 1500"
              value={newServicePrice}
              onChange={(e) => setNewServicePrice(e.target.value)}
              className="w-full input-coastal px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#14213D]/10">
            <button
              type="button"
              onClick={() => setShowAddServiceModal(false)}
              className="px-4 py-2 text-[#5C574F] hover:text-[#202322]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary px-5 py-2 font-semibold"
            >
              Save Service
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
