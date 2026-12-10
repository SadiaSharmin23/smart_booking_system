import React, { useState } from 'react';
import { useAdmin } from '../context/AdminContext';
import { ShieldCheck, LogIn, LogOut, User } from 'lucide-react';
import AuthModal from './AuthModal';

const Navbar = () => {
  const { setCurrentView, authUser, logoutUser } = useAdmin();
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  return (
    <>
      <nav className="navbar">
      <div className="nav-container">
        <div className="nav-brand" onClick={() => setCurrentView('website')}>
          <span className="logo-text">SmartBooking</span>
        </div>

        <ul className="nav-links">
          <li><a href="#home">Home</a></li>
          <li><a href="#services">Services</a></li>
          <li><a href="#reviews">Reviews</a></li>
        </ul>

        <div className="nav-actions" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {authUser ? (
            <>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem', fontWeight: 500 }}>
                <User size={16} /> {authUser.name}
              </span>
              <button className="btn btn-secondary" onClick={logoutUser}>
                <LogOut size={16} style={{ marginRight: '6px' }} />
                Logout
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={() => setIsAuthOpen(true)}>
              <LogIn size={16} style={{ marginRight: '6px' }} />
              Sign In
            </button>
          )}
          <button className="btn btn-primary" onClick={() => setCurrentView('admin')}>
            <ShieldCheck size={18} style={{ marginRight: '6px' }} />
            Admin Dashboard
          </button>
        </div>
      </div>
      </nav>
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </>
  );
};

export default Navbar;
