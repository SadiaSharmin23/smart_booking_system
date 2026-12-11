import React from 'react';
import { Calendar, Clock, MapPin, Trash2, ArrowLeft, Ticket } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { formatBDT } from '../utils/formatters';
import './MyBookings.css';

const MyBookings = () => {
  const { bookings = [], deleteBooking, setCurrentView, authUser } = useAdmin();

  const handleCancel = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    await deleteBooking(bookingId);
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
              return (
                <div key={id} className="my-booking-card">
                  <div className="mb-card-top">
                    <span className={`mb-status-badge status-${status.toLowerCase()}`}>
                      {status}
                    </span>
                    <span className="mb-price">{formatBDT(b.totalPrice || b.amount || 0)}</span>
                  </div>

                  <h3 className="mb-service-name">{b.serviceName || b.serviceTitle || 'Service Booking'}</h3>

                  <div className="mb-meta-list">
                    <div className="mb-meta-item">
                      <Calendar size={15} />
                      <span>{b.bookingDate ? new Date(b.bookingDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    {b.timeSlot && (
                      <div className="mb-meta-item">
                        <Clock size={15} />
                        <span>{b.timeSlot}</span>
                      </div>
                    )}
                    {b.location && (
                      <div className="mb-meta-item">
                        <MapPin size={15} />
                        <span>{b.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="mb-card-footer">
                    <span className="mb-seats">{b.seats || 1} Seat(s)</span>
                    {status !== 'Cancelled' && (
                      <button
                        type="button"
                        className="mb-cancel-btn"
                        onClick={() => handleCancel(id)}
                      >
                        <Trash2 size={14} />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default MyBookings;
