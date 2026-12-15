import React, { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Trash2, ArrowLeft, Ticket, CircleAlert, X, ReceiptText, CheckCircle2, Circle, Phone, Mail } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { formatBDT } from '../utils/formatters';
import './MyBookings.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const MyBookings = () => {
  const { bookings = [], setBookings, cancelBooking, setCurrentView, authUser, authToken } = useAdmin();
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!authToken) return undefined;
    let disposed = false;
    const refreshBookings = async () => {
      try {
        const response = await fetch(`${API_URL}/api/bookings`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!response.ok) return;
        const latestBookings = await response.json();
        if (!disposed && Array.isArray(latestBookings)) {
          setBookings(latestBookings.map((booking) => ({ ...booking, id: booking._id || booking.id })));
        }
      } catch {
        // Keep the last loaded booking statuses if the API is temporarily unavailable.
      }
    };

    refreshBookings();
    const refreshInterval = window.setInterval(refreshBookings, 30_000);
    window.addEventListener('focus', refreshBookings);
    return () => {
      disposed = true;
      window.clearInterval(refreshInterval);
      window.removeEventListener('focus', refreshBookings);
    };
  }, [authToken, setBookings]);

  const handleCancel = (booking) => {
    setBookingToCancel(booking);
  };

  const confirmCancel = async () => {
    if (!bookingToCancel) return;
    setIsCancelling(true);
    const cancelled = await cancelBooking(bookingToCancel._id || bookingToCancel.id);
    setIsCancelling(false);
    if (cancelled) setBookingToCancel(null);
  };

  return (
    <section className="my-bookings-section">
      <div className="my-bookings-container">
        <div className="my-bookings-header">
          <div>
            <button
              type="button"
              className="back-home-btn"
              onClick={() => setCurrentView('website')}
            >
              <ArrowLeft size={16} />
              <span>Back to Home</span>
            </button>
            <h1 className="my-bookings-title">My Bookings</h1>
            <p className="my-bookings-subtitle">
              Manage your reservations and view booking status for {authUser?.name || 'your account'}
            </p>
          </div>
        </div>

        {bookings.length === 0 ? (
          <div className="my-bookings-empty">
            <Ticket size={40} className="empty-icon" />
            <h3>No bookings yet</h3>
            <p>Explore our services and make your first reservation today.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCurrentView('website')}
            >
              Browse Services
            </button>
          </div>
        ) : (
          <div className="my-bookings-grid">
            {bookings.map((b) => {
              const id = b._id || b.id;
              const status = b.bookingStatus || b.status || 'Pending';
              const statusLabel = status === 'Pending' && b.paymentStatus === 'Paid' ? 'Awaiting approval' : status;
              const reference = `SB-${String(id).slice(-8).toUpperCase()}`;
              const terminal = ['Approved', 'Confirmed', 'Rejected', 'Cancelled', 'Completed'].includes(status);
              const journey = [
                { label: 'Details submitted', done: true, at: b.createdAt },
                { label: 'Payment complete', done: b.paymentStatus === 'Paid' || b.paymentStatus === 'Refunded', at: b.paidAt },
                { label: 'Waiting for approval', done: b.paymentStatus === 'Paid' && ['Pending', 'Approved', 'Confirmed', 'Rejected', 'Cancelled', 'Completed'].includes(status), at: b.paidAt },
                { label: status === 'Rejected' || status === 'Cancelled' || status === 'Completed' ? status : 'Approved', done: terminal, at: status === 'Approved' || status === 'Confirmed' || status === 'Completed' ? b.approvedAt : b.cancelledAt || b.rejectedAt },
              ];
              return (
                <div key={id} className="my-booking-card">
                  <div className="mb-card-top">
                    <div className="mb-status-stack">
                      <span className={`mb-status-badge status-${status.toLowerCase()}`}>
                        {statusLabel}
                      </span>
                      {status === 'Cancelled' && (
                        <span className="mb-cancellation-note">
                          Cancelled by {b.cancelledBy === 'Customer' ? 'you' : b.cancelledBy === 'System' ? 'system' : 'admin'}{b.cancelledAt ? ` · ${new Date(b.cancelledAt).toLocaleString()}` : ''}
                        </span>
                      )}
                    </div>
                    <span className="mb-price">{formatBDT(b.totalPrice || b.amount || 0)}</span>
                  </div>

                  <h3 className="mb-service-name">{b.serviceName || b.serviceTitle || 'Service Booking'}</h3>
                  <div className="mb-reference-row"><span>Booking reference</span><strong>{reference}</strong></div>

                  <div className="mb-meta-list">
                    <div className="mb-meta-item">
                      <Calendar size={15} />
                      <span>{b.bookingDate ? new Date(b.bookingDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    {(b.bookingTime || b.timeSlot) && (
                      <div className="mb-meta-item">
                        <Clock size={15} />
                        <span>{b.bookingTime || b.timeSlot}</span>
                      </div>
                    )}
                    {(b.serviceLocation || b.location) && (
                      <div className="mb-meta-item">
                        <MapPin size={15} />
                        <span>{b.serviceLocation || b.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="mb-card-footer">
                    <span className="mb-seats">{b.seats || 1} Seat(s)</span>
                    <span className={`mb-payment-state ${['Paid', 'Refunded'].includes(b.paymentStatus) ? 'is-paid' : ''}`}>{b.paymentStatus === 'Paid' ? 'Payment complete' : b.paymentStatus === 'Refunded' ? 'Refunded' : b.paymentStatus === 'Failed' ? 'Payment failed' : 'Payment pending'}</span>
                    {!['Cancelled', 'Rejected', 'Completed'].includes(status) && (
                      <button
                        type="button"
                        className="mb-cancel-btn"
                        onClick={() => handleCancel(b)}
                      >
                        <Trash2 size={14} />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                  <div className="mb-journey">
                    <h4>Booking journey</h4>
                    {journey.map((step, index) => (
                      <div className={`mb-journey-step ${step.done ? 'is-done' : ''}`} key={`${step.label}-${index}`}>
                        {step.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                        <span>{step.label}</span>
                        {step.at && <time>{new Date(step.at).toLocaleString()}</time>}
                      </div>
                    ))}
                  </div>
                  <div className="mb-booking-details">
                    <div><span>Payment</span><strong>{b.paymentMethod || '—'} · {b.paymentStatus || 'Pending'}</strong></div>
                    <div><span>Refund</span><strong>{b.refundStatus === 'NotRefunded' ? 'Not refunded' : b.refundStatus || 'Not applicable'}{b.refundUpdatedAt ? ` · ${new Date(b.refundUpdatedAt).toLocaleDateString()}` : ''}</strong></div>
                    {b.cancellationReason && <div><span>Cancellation reason</span><strong>{b.cancellationReason}</strong></div>}
                    <div><span>Cancellation policy</span><strong>Cancellation does not automatically issue a refund.</strong></div>
                    {(b.serviceContactPhone || b.serviceContactEmail) && <div className="mb-service-contact"><span>Service contact</span>{b.serviceContactPhone && <a href={`tel:${b.serviceContactPhone}`}><Phone size={14} />{b.serviceContactPhone}</a>}{b.serviceContactEmail && <a href={`mailto:${b.serviceContactEmail}`}><Mail size={14} />{b.serviceContactEmail}</a>}</div>}
                    <button className="mb-receipt-btn" type="button" onClick={() => window.print()}><ReceiptText size={15} /> Print booking receipt</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {bookingToCancel && (
        <div className="cancel-confirm-overlay" onClick={() => !isCancelling && setBookingToCancel(null)}>
          <div
            className="cancel-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cancel-booking-title"
            aria-describedby="cancel-booking-message"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="cancel-dialog-close" type="button" aria-label="Close" onClick={() => setBookingToCancel(null)} disabled={isCancelling}><X size={18} /></button>
            <span className="cancel-dialog-icon"><CircleAlert size={26} /></span>
            <p className="cancel-dialog-eyebrow">CANCEL RESERVATION</p>
            <h2 id="cancel-booking-title">Are you sure?</h2>
            <p className="cancel-dialog-summary">{bookingToCancel.serviceName} · {bookingToCancel.bookingDate} · {formatBDT(bookingToCancel.totalPrice || 0)}</p>
            <div className={`cancel-refund-notice ${bookingToCancel.paymentStatus === 'Paid' ? 'is-paid' : ''}`} id="cancel-booking-message">
              {bookingToCancel.paymentStatus === 'Paid'
                ? 'This booking has been paid. Cancelling it now will not issue a refund.'
                : 'This booking has not been paid. Cancelling it will close the reservation request.'}
            </div>
            <div className="cancel-dialog-actions">
              <button type="button" className="cancel-keep-btn" onClick={() => setBookingToCancel(null)} disabled={isCancelling}>Keep booking</button>
              <button type="button" className="cancel-confirm-btn" onClick={confirmCancel} disabled={isCancelling}>{isCancelling ? 'Cancelling…' : 'Cancel booking'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default MyBookings;
