import React, { useState } from 'react';
import { useAdmin } from '../../../context/AdminContext';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';
import AnalyticsDashboard from '../AnalyticsDashboard';
import AvailabilityManager from '../AvailabilityManager';
import { formatEmail, formatBDT } from '../../../utils/formatters';
import {
  ConciergeBell,
  CalendarCheck,
  Clock,
  MessageSquareQuote,
  ArrowRight,
  Eye,
  Sparkles
} from 'lucide-react';
import './DashboardOverview.css';

const DashboardOverview = () => {
  const { services, bookings, feedback, setActiveTab } = useAdmin();
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Core Statistics (Only 4 Cards)
  const totalServices = services.length;
  const totalBookings = bookings.length;
  const pendingBookings = bookings.filter((b) => b.bookingStatus === 'Pending').length;
  const confirmedBookings = bookings.filter((b) => b.bookingStatus === 'Confirmed').length;
  const approvedBookings = bookings.filter((b) => b.bookingStatus === 'Approved').length;
  const completedBookings = bookings.filter((b) => b.bookingStatus === 'Completed').length;
  const closedBookings = bookings.filter((b) => ['Cancelled', 'Rejected'].includes(b.bookingStatus)).length;
  const bookingInsights = [
    { label: 'Confirmed', count: confirmedBookings + approvedBookings, color: '#10b981' },
    { label: 'Pending', count: pendingBookings, color: '#f59e0b' },
    { label: 'Completed', count: completedBookings, color: '#6366f1' },
    { label: 'Cancelled / rejected', count: closedBookings, color: '#94a3b8' },
  ];
  const totalFeedback = feedback.length;

  const statsCards = [
    {
      title: 'Total Services',
      value: totalServices,
      icon: ConciergeBell,
      color: 'indigo',
      targetTab: 'services'
    },
    {
      title: 'Total Bookings',
      value: totalBookings,
      icon: CalendarCheck,
      color: 'sky',
      targetTab: 'bookings'
    },
    {
      title: 'Pending Bookings',
      value: pendingBookings,
      icon: Clock,
      color: 'amber',
      targetTab: 'bookings'
    },
    {
      title: 'Total Feedback',
      value: totalFeedback,
      icon: MessageSquareQuote,
      color: 'purple',
      targetTab: 'feedback'
    }
  ];

  const recentBookings = bookings.slice(0, 4);

  return (
    <div className="dashboard-overview-page">
      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow"><Sparkles size={14} /> SMARTBOOKING OVERVIEW</span>
          <h1>Your business, at a glance.</h1>
          <p>Track reservations, service performance, and what needs your attention today.</p>
        </div>
        <button className="dashboard-primary-action" onClick={() => setActiveTab('bookings')}>
          Manage bookings <ArrowRight size={16} />
        </button>
      </section>

      {/* Stat Cards Row (Only 4 Cards) */}
      <div className="stats-cards-grid">
        {statsCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`stat-card card-theme-${card.color}`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveTab(card.targetTab)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') setActiveTab(card.targetTab);
              }}
            >
              <div className="stat-card-header">
                <span className="stat-title">{card.title}</span>
                <div className="stat-icon-wrapper">
                  <Icon size={18} />
                </div>
              </div>
              <div className="stat-value">{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* Compact Status Chart & Recent Activity Grid */}
      <div className="overview-split-grid">
        {/* Compact Recent Bookings Section */}
        <div className="overview-card-box recent-bookings-box">
          <div className="box-header">
            <div>
              <h3>Recent Bookings</h3>
              <p className="box-subtitle">Latest customer reservation activity</p>
            </div>
            <button
              className="view-all-link-btn"
              onClick={() => setActiveTab('bookings')}
            >
              View All <ArrowRight size={14} />
            </button>
          </div>

          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentBookings.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="cust-cell">
                        <span className="cust-name">{b.customerName}</span>
                        <span className="cust-email">{formatEmail(b.customerEmail)}</span>
                      </div>
                    </td>
                    <td className="truncate-cell">{b.serviceName}</td>
                    <td>{b.bookingDate}</td>
                    <td>
                      <StatusBadge status={b.bookingStatus} type="booking" />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="action-icon-btn"
                        onClick={() => setSelectedBooking(b)}
                        title="View Details"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Booking status insights */}
        <div className="overview-card-box booking-insights-box">
          <div className="box-header">
            <div>
              <h3>Booking Insights</h3>
              <p className="box-subtitle">A snapshot of reservation health</p>
            </div>
            <span className="insights-total"><strong>{totalBookings}</strong><small>Total</small></span>
          </div>

          <div className="insights-stack" aria-label="Booking status proportions">
            {bookingInsights.map((item) => (
              <span key={item.label} style={{ width: `${totalBookings ? (item.count / totalBookings) * 100 : 0}%`, backgroundColor: item.color }} title={`${item.label}: ${item.count}`} />
            ))}
          </div>
          <div className="insights-breakdown">
            {bookingInsights.map((item) => (
              <div className="insight-row" key={item.label}>
                <span className="insight-label"><i style={{ backgroundColor: item.color }} />{item.label}</span>
                <strong>{item.count}</strong>
                <small>{totalBookings ? Math.round((item.count / totalBookings) * 100) : 0}%</small>
              </div>
            ))}
          </div>
          <button className="insights-footer" onClick={() => setActiveTab('bookings')}>
            Review all reservations <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Booking Quick View Modal */}
      {selectedBooking && (
        <Modal
          isOpen={!!selectedBooking}
          onClose={() => setSelectedBooking(null)}
          title={`Booking Details #${selectedBooking.id}`}
          size="md"
        >
          <div className="booking-modal-detail">
            <div className="detail-row">
              <span className="lbl">Customer Name:</span>
              <span className="val">{selectedBooking.customerName}</span>
            </div>
            <div className="detail-row">
              <span className="lbl">Customer Email:</span>
              <span className="val">{selectedBooking.customerEmail}</span>
            </div>
            <div className="detail-row">
              <span className="lbl">Service:</span>
              <span className="val">{selectedBooking.serviceName}</span>
            </div>
            <div className="detail-row">
              <span className="lbl">Date & Time:</span>
              <span className="val">
                {selectedBooking.bookingDate} at {selectedBooking.bookingTime || '14:00'}
              </span>
            </div>
            <div className="detail-row">
              <span className="lbl">Seats Reserved:</span>
              <span className="val">{selectedBooking.seats} Seat(s)</span>
            </div>
            <div className="detail-row">
              <span className="lbl">Total Price:</span>
              <span className="val font-bold">{formatBDT(selectedBooking.totalPrice)}</span>
            </div>
            <div className="detail-row">
              <span className="lbl">Status:</span>
              <span className="val">
                <StatusBadge status={selectedBooking.bookingStatus} type="booking" />
              </span>
            </div>
          </div>
        </Modal>
      )}

      <AnalyticsDashboard />
      <AvailabilityManager />
    </div>
  );
};

export default DashboardOverview;
