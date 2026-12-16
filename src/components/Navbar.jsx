import React, { useState, useRef, useEffect } from 'react';
import { useAdmin } from '../context/AdminContext';
import {
  LogIn,
  LogOut,
  User,
  ChevronDown,
  Utensils,
  Bed,
  Sun,
  Plane,
  Ticket,
  LayoutGrid,
  Settings,
  Bell,
} from 'lucide-react';
import AuthModal from './AuthModal';

const SERVICE_CATEGORIES = [
  { label: 'All Services', value: 'All', icon: LayoutGrid },
  { label: 'Restaurants', value: 'Restaurant', icon: Utensils },
  { label: 'Hotels', value: 'Hotel', icon: Bed },
  { label: 'Resorts', value: 'Resort', icon: Sun },
  { label: 'Flights', value: 'Flight', icon: Plane },
  { label: 'Events', value: 'Events', icon: Ticket },
];

const Navbar = () => {
  const { setCurrentView, authUser, logoutUser, setPublicCategoryFilter, bookings = [] } = useAdmin();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isServicesOpen, setIsServicesOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsServicesOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCategorySelect = (categoryValue) => {
    setPublicCategoryFilter(categoryValue);
    setIsServicesOpen(false);
    setCurrentView('website');
    setTimeout(() => {
      const servicesSection = document.getElementById('services');
      if (servicesSection) {
        servicesSection.scrollIntoView({ behavior: 'smooth' });
      }
    }, 50);
  };

  const handleNavSection = (id) => {
    setCurrentView('website');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el) {
        if (id === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
        else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }));
  };

  const handleHomeClick = () => {
    setCurrentView('website');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  };

  const handleContactClick = (e) => {
    e.preventDefault();
    setCurrentView('contact');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-brand" onClick={handleHomeClick}>
            <span className="logo-text">SmartBooking</span>
          </div>

          <ul className="nav-links">
            <li><a href="#home" onClick={(e) => { e.preventDefault(); handleNavSection('home'); }}>Home</a></li>
            <li className="nav-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="nav-dropdown-trigger"
                onClick={() => setIsServicesOpen((prev) => !prev)}
                aria-expanded={isServicesOpen}
              >
                Services
                <ChevronDown size={15} className={`dropdown-chevron ${isServicesOpen ? 'open' : ''}`} />
              </button>
              {isServicesOpen && (
                <div className="nav-dropdown-menu">
                  {SERVICE_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        className="nav-dropdown-item"
                        onClick={() => handleCategorySelect(cat.value)}
                      >
                        <Icon size={16} className="dropdown-item-icon" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
            <li><a href="#reviews" onClick={(e) => { e.preventDefault(); handleNavSection('reviews'); }}>Reviews</a></li>
            <li><a href="#contact" onClick={handleContactClick}>Contact</a></li>
          </ul>

          <div className="nav-actions">
            {authUser ? (
              <>
                <div className="nav-notif-wrap" ref={notifRef}>
                  <button
                    type="button"
                    className="nav-notif-btn"
                    onClick={() => setIsNotifOpen((prev) => !prev)}
                    title="Booking Notifications"
                  >
                    <Bell size={17} />
                    {bookings.length > 0 && (
                      <span className="nav-notif-badge">{bookings.length}</span>
                    )}
                  </button>
                  {isNotifOpen && (
                    <div className="nav-notif-dropdown">
                      <div className="notif-dropdown-header">
                        <strong>Booking Updates</strong>
                        <span>{bookings.length} total</span>
                      </div>
                      {bookings.length === 0 ? (
                        <p className="notif-empty">No booking notifications yet.</p>
                      ) : (
                        <div className="notif-list">
                          {bookings.slice(0, 6).map((b) => {
                            const status = String(b.bookingStatus || b.status || 'Pending').trim();
                            const normalizedStatus = status.toLowerCase();
                            const statusLabel = ['approved', 'confirmed'].includes(normalizedStatus)
                              ? 'Approved'
                              : ['rejected', 'cancelled'].includes(normalizedStatus)
                              ? 'Rejected'
                              : status;
                            return (
                              <div
                                key={b._id || b.id}
                                className={`notif-item notif-${normalizedStatus}`}
                                onClick={() => {
                                  setIsNotifOpen(false);
                                  setCurrentView('my-bookings');
                                }}
                              >
                                <div className="notif-item-top">
                                  <strong>{b.serviceName || b.serviceTitle || 'Service'}</strong>
                                  <span className={`notif-status status-${normalizedStatus}`}>
                                    {statusLabel}
                                  </span>
                                </div>
                                <p className="notif-detail">
                                  {b.bookingDate
                                    ? new Date(b.bookingDate).toLocaleDateString()
                                    : ''}{' '}
                                  {b.timeSlot ? `• ${b.timeSlot}` : ''} • {b.seats || 1} Seat(s)
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {authUser.role !== 'admin' && (
                  <button
                    type="button"
                    className="btn btn-secondary nav-btn-sm"
                    onClick={() => setCurrentView('my-bookings')}
                  >
                    My Bookings
                  </button>
                )}
                <span className="nav-user-pill">
                  <User size={15} /> {authUser.name}
                </span>
                <button className="btn btn-secondary nav-btn-sm" onClick={logoutUser}>
                  <LogOut size={15} />
                  Logout
                </button>
              </>
            ) : (
              <button className="btn btn-primary nav-btn-sm" onClick={() => setIsAuthOpen(true)}>
                <LogIn size={15} />
                Sign In
              </button>
            )}
            <button
              className="nav-admin-link"
              onClick={() => setCurrentView('admin')}
              title="Open Admin Dashboard"
            >
              <Settings size={15} />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </nav>
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </>
  );
};

export default Navbar;
