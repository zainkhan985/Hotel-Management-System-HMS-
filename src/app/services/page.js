'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import {
  Utensils,
  PlusCircle,
  Clock,
  CheckCircle2,
  XCircle,
  Coffee,
  Sparkles,
  Car,
  Shirt,
  Wine,
  HelpCircle,
  BedDouble
} from 'lucide-react';

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [queue, setQueue] = useState([]);
  const [inHouseStays, setInHouseStays] = useState([]);
  const [loading, setLoading] = useState(true);

  // New order form
  const [selectedStayId, setSelectedStayId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [orderQty, setOrderQty] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('');

  // Modals
  const [showAddServiceModal, setShowAddServiceModal] = useState(false);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('restaurant');
  const [newServicePrice, setNewServicePrice] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      const [sRes, qRes, ihRes] = await Promise.all([
        api.getServices(),
        api.getServiceQueue(),
        api.getInHouseStays()
      ]);

      if (sRes.success) setServices(sRes.data);
      if (qRes.success) setQueue(qRes.data);
      if (ihRes.success) {
        setInHouseStays(ihRes.data);
        if (ihRes.data.length > 0 && !selectedStayId) {
          setSelectedStayId(ihRes.data[0].stay_id);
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
  }, []);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (!selectedStayId || !selectedServiceId) {
      alert('Please select both an in-house room and a service item');
      return;
    }

    try {
      const res = await api.placeOrder({
        stay_id: Number(selectedStayId),
        service_id: Number(selectedServiceId),
        quantity: Number(orderQty)
      });
      if (res.success) {
        alert('Order placed successfully! Added to kitchen / service queue.');
        setOrderQty(1);
        setSelectedServiceId('');
        loadData();
      }
    } catch (err) {
      alert(err.message || 'Failed to place order');
    }
  }

  async function handleUpdateStatus(orderId, newStatus) {
    try {
      await api.updateOrderStatus(orderId, newStatus);
      loadData();
    } catch (err) {
      alert(err.message || 'Status update failed');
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
      alert('Service catalog updated!');
      setShowAddServiceModal(false);
      setNewServiceName('');
      setNewServicePrice('');
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to add service');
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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Room Services &amp; POS Orders</h1>
          <p className="text-sm text-slate-400 mt-1">
            Dispatch meals, laundry, spa services, and transport to in-house guests with rate snapshots.
          </p>
        </div>
        <button
          onClick={() => setShowAddServiceModal(true)}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs px-4 py-2.5 rounded-xl transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Catalog Service</span>
        </button>
      </div>

      {/* POS Order Placement Station */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <Utensils className="w-4 h-4 text-blue-400" />
            <span>Order Station for In-House Guest</span>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            {inHouseStays.length} Occupied Rooms Currently Active
          </span>
        </div>

        {inHouseStays.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No in-house guests are currently checked in. Orders can only be billed to active stays.
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="space-y-4 text-xs">
            {/* Step 1: In-House Room Selection */}
            <div>
              <label className="text-slate-400 block mb-1 font-medium">1. Select In-House Guest Room</label>
              <select
                value={selectedStayId}
                onChange={(e) => setSelectedStayId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs"
                required
              >
                {inHouseStays.map((s) => (
                  <option key={s.stay_id} value={s.stay_id}>
                    Room {s.room_number} - {s.guest_name} ({s.room_type})
                  </option>
                ))}
              </select>
            </div>

            {/* Step 2: Category Filter */}
            <div>
              <label className="text-slate-400 block mb-1.5 font-medium">2. Choose Category</label>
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                      categoryFilter === c.val
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Item Selection Cards */}
            <div>
              <label className="text-slate-400 block mb-1.5 font-medium">3. Select Item from Catalog</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-56 overflow-y-auto p-1">
                {filteredServices.map((svc) => {
                  const isSelected = String(selectedServiceId) === String(svc.service_id);
                  const Icon = categoryIcons[svc.category] || HelpCircle;

                  return (
                    <button
                      key={svc.service_id}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.service_id)}
                      className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-blue-600/25 border-blue-500 text-white ring-1 ring-blue-500'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className="w-4 h-4 text-blue-400" />
                        <span className="text-[10px] uppercase font-mono text-slate-500">{svc.category}</span>
                      </div>
                      <div className="mt-2 font-medium text-white text-xs">{svc.name}</div>
                      <div className="mt-1 font-mono text-emerald-400 font-semibold">
                        PKR {Number(svc.price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Quantity & Submit */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Quantity:</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-center font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedServiceId}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition text-xs"
              >
                Send Order to Kitchen / Desk
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Live Service Orders Queue */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Live Service Orders Queue</h2>
            <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-mono">
              {queue.length}
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Cancelled orders are excluded from billing (Query 6.4)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/40 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Room</th>
                <th className="py-3 px-4">Item &amp; Category</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-right">Price Snapshot</th>
                <th className="py-3 px-4 text-right">Line Total</th>
                <th className="py-3 px-4">Ordered At</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {queue.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-500">
                    No active service orders in queue.
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.order_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-white">
                      Room {item.room_number}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{item.service_name}</div>
                      <div className="text-[10px] text-slate-500 uppercase">{item.category}</div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-200">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-400">
                      PKR {Number(item.unit_price).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white">
                      PKR {Number(item.line_total).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {item.ordered_at}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-center">
                      {item.status === 'ordered' && (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'delivered')}
                            className="text-xs bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 px-2 py-1 rounded-lg transition"
                          >
                            Mark Delivered
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'cancelled')}
                            className="text-xs bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 border border-rose-500/30 px-2 py-1 rounded-lg transition"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {item.status === 'delivered' && (
                        <span className="text-[11px] text-emerald-400 font-medium">Billed to Stay</span>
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
            <label className="text-slate-400 block mb-1 font-medium">Service Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Continental Breakfast, Airport Drop"
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="text-slate-400 block mb-1 font-medium">Category</label>
            <select
              value={newServiceCategory}
              onChange={(e) => setNewServiceCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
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
            <label className="text-slate-400 block mb-1 font-medium">Price (PKR) *</label>
            <input
              type="number"
              min="0"
              required
              placeholder="e.g. 1500"
              value={newServicePrice}
              onChange={(e) => setNewServicePrice(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowAddServiceModal(false)}
              className="px-4 py-2 text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium"
            >
              Save Service
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
