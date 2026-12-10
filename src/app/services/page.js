'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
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
  const [services, setServices] = useState([]);
  const [queue, setQueue] = useState([]);
  const [inHouseStays, setInHouseStays] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedStayId, setSelectedStayId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [orderQty, setOrderQty] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('');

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
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1F4E5F]/10">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#1F4E5F] font-semibold block mb-1">
            Concierge &amp; Dining
          </span>
          <h1 className="text-3xl text-[#1F4E5F]">Room Services &amp; POS Orders</h1>
          <p className="text-sm text-[#6F7C82] mt-1">
            Dispatch meals, laundry, spa services, and transport to in-house guests with rate snapshots.
          </p>
        </div>
        <button
          onClick={() => setShowAddServiceModal(true)}
          className="btn-secondary flex items-center gap-2 font-semibold text-xs px-5 py-2.5"
        >
          <PlusCircle className="w-4 h-4 text-[#E07A5F]" />
          <span>Add Catalog Service</span>
        </button>
      </div>

      {/* POS Order Placement Station */}
      <div className="card p-6 lg:p-7 space-y-5">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1F4E5F]/10">
          <div className="flex items-center gap-2.5 text-[#1F4E5F]">
            <Utensils className="w-4 h-4 text-[#E07A5F]" />
            <h2 className="text-xl text-[#1F4E5F]">Order Station for In-House Guest</h2>
          </div>
          <span className="text-xs text-[#6F7C82] font-mono bg-[#F4EFE6] px-3 py-1 rounded-full">
            {inHouseStays.length} Occupied Room(s) Active
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-[#6F7C82] text-xs">Loading active stays and catalog...</div>
        ) : inHouseStays.length === 0 ? (
          <div className="p-8 text-center text-[#6F7C82] text-xs">
            No in-house guests are currently checked in. Orders can only be billed to active stays.
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="space-y-5 text-xs">
            <div>
              <label className="text-[#6F7C82] block mb-1.5 font-medium">1. Select In-House Guest Room</label>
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
              <label className="text-[#6F7C82] block mb-2 font-medium">2. Choose Category</label>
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
                        ? 'bg-[#1F4E5F] text-white font-semibold'
                        : 'bg-[#F4EFE6] text-[#6F7C82] hover:text-[#22313A]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[#6F7C82] block mb-2 font-medium">3. Select Item from Catalog</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 max-h-60 overflow-y-auto p-1">
                {filteredServices.map((svc) => {
                  const isSelected = String(selectedServiceId) === String(svc.service_id);
                  const Icon = categoryIcons[svc.category] || HelpCircle;

                  return (
                    <button
                      key={svc.service_id}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.service_id)}
                      className={`p-3.5 rounded-[12px] text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-[#8FBFB0]/30 ring-2 ring-[#1F4E5F] text-[#1F4E5F]'
                          : 'bg-[#F4EFE6] hover:bg-[#EAE3D6] text-[#22313A]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className="w-4 h-4 text-[#E07A5F]" />
                        <span className="text-[10px] uppercase font-mono text-[#6F7C82]">{svc.category}</span>
                      </div>
                      <div className="mt-2.5 font-semibold text-[#1F4E5F] text-xs">{svc.name}</div>
                      <div className="mt-1 font-mono text-[#1E4D42] font-semibold">
                        PKR {Number(svc.price).toLocaleString()}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#1F4E5F]/10">
              <div className="flex items-center gap-2.5">
                <span className="text-[#6F7C82] font-medium">Quantity:</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="w-20 input-coastal px-2.5 py-1.5 text-center font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedServiceId}
                className="btn-primary disabled:opacity-50 font-semibold px-6 py-2.5 text-xs"
              >
                Send Order to Kitchen / Desk
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Live Service Orders Queue */}
      <div className="card overflow-hidden">
        <div className="p-5 bg-[#EFE9DE]/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#E9B949]" />
            <h2 className="text-lg text-[#1F4E5F]">Live Service Orders Queue</h2>
            <span className="text-xs bg-[#E9B949]/25 text-[#73530B] px-2.5 py-0.5 rounded-full font-mono font-semibold">
              {queue.length}
            </span>
          </div>
          <span className="text-[11px] text-[#6F7C82]">
            Cancelled orders are excluded from billing.
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#22313A]">
            <thead className="bg-[#EFE9DE] text-[#6F7C82] font-semibold uppercase tracking-wider text-[11px]">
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
            <tbody className="divide-y divide-[#1F4E5F]/10">
              {queue.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-[#6F7C82]">
                    All caught up. No active service orders in queue.
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.order_id} className="hover:bg-[#F4EFE6]/60 transition-colors">
                    <td className="py-3.5 px-5 font-mono font-bold text-[#1F4E5F]">
                      Room {item.room_number}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#22313A]">{item.service_name}</div>
                      <div className="text-[10px] text-[#6F7C82] uppercase">{item.category}</div>
                    </td>
                    <td className="py-3.5 px-5 text-center font-bold text-[#1F4E5F]">
                      {item.quantity}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#6F7C82]">
                      PKR {Number(item.unit_price).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-bold text-[#1F4E5F]">
                      PKR {Number(item.line_total).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[#6F7C82] text-[11px]">
                      {item.ordered_at}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      {item.status === 'ordered' && (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'delivered')}
                            className="text-xs bg-[#5FA392]/20 hover:bg-[#5FA392]/30 text-[#1E4D42] px-3 py-1 rounded-full font-semibold transition"
                          >
                            Mark Delivered
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(item.order_id, 'cancelled')}
                            className="text-xs bg-[#E07A5F]/20 hover:bg-[#E07A5F]/30 text-[#8F3B26] px-3 py-1 rounded-full font-semibold transition"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {item.status === 'delivered' && (
                        <span className="text-[11px] text-[#1E4D42] font-semibold">Billed to Stay</span>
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
            <label className="text-[#6F7C82] block mb-1 font-medium">Service Name *</label>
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
            <label className="text-[#6F7C82] block mb-1 font-medium">Category</label>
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
            <label className="text-[#6F7C82] block mb-1 font-medium">Price (PKR) *</label>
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

          <div className="flex justify-end gap-3 pt-3 border-t border-[#1F4E5F]/10">
            <button
              type="button"
              onClick={() => setShowAddServiceModal(false)}
              className="px-4 py-2 text-[#6F7C82] hover:text-[#22313A]"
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
