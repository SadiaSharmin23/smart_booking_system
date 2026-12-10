import React, { useState, useRef, useEffect } from 'react';
import { useAdmin } from '../context/AdminContext';
import {
  LogIn,
  LogOut,
  User,
  ChevronDown,
  Utensils,
  Bed,
  Stethoscope,
  Sun,
  Plane,
  Ticket,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import AuthModal from './AuthModal';

const SERVICE_CATEGORIES = [
  { label: 'All Services', value: 'All', icon: LayoutGrid },
  { label: 'Restaurants', value: 'Restaurant', icon: Utensils },
  { label: 'Hotels', value: 'Hotel', icon: Bed },
  { label: 'Doctors', value: 'Doctor', icon: Stethoscope },
  { label: 'Resorts', value: 'Resort', icon: Sun },
  { label: 'Flights', value: 'Flight', icon: Plane },
  { label: 'Events', value: 'Events', icon: Ticket },
];

const Navbar = () => {
  const { setCurrentView, authUser, logoutUser, setPublicCategoryFilter } = useAdmin();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isServicesOpen, setIsServicesOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsServicesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCategorySelect = (categoryValue) => {
    setPublicCategoryFilter(categoryValue);
    setIsServicesOpen(false);
    const servicesSection = document.getElementById('services');
    if (servicesSection) {
      servicesSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-brand" onClick={() => setCurrentView('website')}>
            <span className="logo-text">SmartBooking</span>
          </div>

          <ul className="nav-links">
            <li><a href="#home">Home</a></li>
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
            <li><a href="#reviews">Reviews</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>

          <div className="nav-actions">
            {authUser ? (
              <>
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
