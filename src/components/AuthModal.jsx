import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAdmin } from '../context/AdminContext';
import { X, LogIn, UserPlus, User, Mail, Lock } from 'lucide-react';
import './PublicBookingModal.css';

const AuthModal = ({ isOpen, onClose, initialMode = 'login' }) => {
  const { loginUser, registerUser } = useAdmin();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'register' && !name.trim()) {
      setErrorMsg('Name is required');
      return;
    }
    if (!email.trim() || !password) {
      setErrorMsg('Email and password are required');
      return;
    }

    setIsSubmitting(true);
    const result =
      mode === 'register'
        ? await registerUser({ name: name.trim(), email: email.trim(), password })
        : await loginUser({ email: email.trim(), password });
    setIsSubmitting(false);

    if (result.success) {
      setName('');
      setEmail('');
      setPassword('');
      onClose();
    } else {
      setErrorMsg(result.error || 'Authentication failed');
    }
  };

  return createPortal(
    <div className="public-modal-overlay" onClick={onClose}>
      <div className="public-modal-content" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <button className="public-modal-close" onClick={onClose} aria-label="Close modal">
          <X size={20} />
        </button>

        <div className="modal-service-header" style={{ marginBottom: '1.25rem' }}>
          <span className="service-badge-pill">
            {mode === 'login' ? 'Account Access' : 'New Account'}
          </span>
          <h2 style={{ margin: '0.5rem 0 0.25rem', fontSize: '1.5rem', color: '#0f172a' }}>
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h2>
          <p className="service-loc">
            {mode === 'login'
              ? 'Sign in to book services and manage your reservations.'
              : 'Register a new account to start booking.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="public-booking-form">
          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <div className="input-with-icon">
                <User size={16} className="field-icon" />
                <input
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <div className="input-with-icon">
              <Mail size={16} className="field-icon" />
              <input
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-with-icon">
              <Lock size={16} className="field-icon" />
              <input
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
          </div>

          {errorMsg && (
            <div style={{ color: '#ef4444', fontSize: '0.875rem', fontWeight: 500 }}>
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '0.8rem 1.25rem', marginTop: '0.25rem' }}
            disabled={isSubmitting}
          >
            {mode === 'login' ? <LogIn size={16} style={{ marginRight: 6 }} /> : <UserPlus size={16} style={{ marginRight: 6 }} />}
            {isSubmitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register'}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.9rem', color: '#64748b' }}>
          {mode === 'login' ? (
            <span>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                style={{ background: 'none', border: 'none', color: '#4f46e5', cursor: 'pointer', fontWeight: 600 }}
              >
                Register
              </button>
            </span>
          ) : (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                style={{ background: 'none', border: 'none', color: '#4f46e5', cursor: 'pointer', fontWeight: 600 }}
              >
                Sign In
              </button>
            </span>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default AuthModal;
