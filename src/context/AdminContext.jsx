import React, { createContext, useContext, useState, useEffect, useCallback, useId, useRef } from 'react';
import {
  INITIAL_SERVICES,
  INITIAL_FEEDBACK,
  INITIAL_SETTINGS
} from '../data/adminData';

const AdminContext = createContext();

const STORAGE_KEYS = {
  SERVICES: 'sb_admin_services_v1',
  BOOKINGS: 'sb_admin_bookings_v1',
  FEEDBACK: 'sb_admin_feedback_v1',
  SETTINGS: 'sb_admin_settings_v1',
  THEME: 'sb_admin_theme_v1',
  AUTH: 'sb_admin_auth_v1',
  TOKEN: 'sb_auth_token_v1',
  USER: 'sb_auth_user_v1'
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const AdminProvider = ({ children }) => {
  // Services State
  const [services, setServices] = useState(INITIAL_SERVICES);

  // Bookings State
  const [bookings, setBookings] = useState([]);

  // Feedback State
  const [feedback, setFeedback] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
      return saved ? JSON.parse(saved) : INITIAL_FEEDBACK;
    } catch {
      return INITIAL_FEEDBACK;
    }
  });

  // Settings State
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return saved ? JSON.parse(saved) : INITIAL_SETTINGS;
    } catch {
      return INITIAL_SETTINGS;
    }
  });

  // Theme State ('light' | 'dark')
  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      return saved || 'light';
    } catch {
      return 'light';
    }
  });

  // Signed-in user and JWT auth state
  const [authToken, setAuthToken] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.TOKEN) || '';
    } catch {
      return '';
    }
  });

  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH);
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
      const userRaw = localStorage.getItem(STORAGE_KEYS.USER);
      const user = userRaw ? JSON.parse(userRaw) : null;
      return saved === 'true' && Boolean(token) && user?.role === 'admin';
    } catch {
      return false;
    }
  });

  const saveAuthSession = (token, user) => {
    setAuthToken(token);
    setAuthUser(user);
    const isAdmin = user?.role === 'admin';
    setIsAdminAuthenticated(isAdmin);
    try {
      localStorage.setItem(STORAGE_KEYS.TOKEN, token);
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      if (isAdmin) {
        localStorage.setItem(STORAGE_KEYS.AUTH, 'true');
      } else {
        localStorage.removeItem(STORAGE_KEYS.AUTH);
      }
    } catch { /* Browser storage can be disabled. */ }
  };

  const clearAuthSession = () => {
    setAuthToken('');
    setAuthUser(null);
    setIsAdminAuthenticated(false);
    setBookings([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER);
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    } catch { /* Browser storage can be disabled. */ }
  };

  const registerUser = async ({ name, email, password }) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        return { success: false, error: data.error || 'Registration failed' };
      }
      saveAuthSession(data.token, data.user);
      addToast(`Welcome, ${data.user.name}! Account created.`, 'success');
      return { success: true, user: data.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const loginUser = async ({ email, password }) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        return { success: false, error: data.error || 'Invalid credentials' };
      }
      saveAuthSession(data.token, data.user);
      addToast(`Signed in as ${data.user.name}`, 'success');
      return { success: true, user: data.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const logoutUser = () => {
    clearAuthSession();
    addToast('Signed out.', 'info');
  };

  const loginAdmin = async (password, email = 'admin@smartbooking.com') => {
    const result = await loginUser({ email, password });
    if (!result.success) {
      return { success: false, error: result.error };
    }
    if (result.user?.role !== 'admin') {
      clearAuthSession();
      return { success: false, error: 'Admin privileges required.' };
    }
    addToast('Admin Dashboard unlocked successfully!', 'success');
    return { success: true };
  };

  const logoutAdmin = () => {
    clearAuthSession();
    setCurrentView('website');
    addToast('Admin Dashboard locked.', 'info');
  };

  // Active View: 'website' | 'admin'
  const [currentView, setCurrentView] = useState('website');

  // Active Admin Page: 'dashboard' | 'services' | 'bookings' | 'feedback' | 'settings'
  const [activeTab, setActiveTab] = useState('dashboard');

  // Public frontend state
  const [publicCategoryFilter, setPublicCategoryFilter] = useState('All');

  // Sidebar Collapsed State
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Global Toast Notifications
  const [toasts, setToasts] = useState([]);

  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  });

  // Fetch services publicly, and bookings when authenticated
  useEffect(() => {
    const fetchPublicServices = async () => {
      try {
        const res = await fetch(`${API_URL}/api/services`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            const normalized = data.map((item) => ({
              ...item,
              id: item._id || item.id,
            }));
            setServices(normalized);
          }
        }
      } catch {
        // Keep INITIAL_SERVICES fallback if backend is unreachable
      }
    };

    if (!authToken) {
      fetchPublicServices();
      return;
    }

    const fetchData = async () => {
      try {
        const headers = { Authorization: `Bearer ${authToken}` };
        const [servicesRes, bookingsRes] = await Promise.all([
          fetch(`${API_URL}/api/services`, { headers }),
          fetch(`${API_URL}/api/bookings`, { headers }),
        ]);

        if (servicesRes.status === 401 || bookingsRes.status === 401) {
          clearAuthSession();
          return;
        }

        if (servicesRes.ok) {
          const servicesData = await servicesRes.json();
          if (Array.isArray(servicesData) && servicesData.length > 0) {
            setServices(servicesData.map((s) => ({ ...s, id: s._id })));
          } else {
            setServices(INITIAL_SERVICES);
          }
        }

        if (bookingsRes.ok) {
          const bookingsData = await bookingsRes.json();
          setBookings(bookingsData.map((b) => ({ ...b, id: b._id })));
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
  }, [authToken]);

  // Sync to local storage
  // Local storage for services and bookings is disabled as we use MongoDB
  // useEffect(() => {
  //   try {
  //     localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
  //   } catch (e) {}
  // }, [services]);

  // useEffect(() => {
  //   try {
  //     localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
  //   } catch (e) {}
  // }, [bookings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(feedback));
    } catch { /* Browser storage can be disabled. */ }
  }, [feedback]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch { /* Browser storage can be disabled. */ }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, themeMode);
    } catch { /* Browser storage can be disabled. */ }

    if (themeMode === 'dark') {
      document.body.classList.add('admin-dark-mode');
    } else {
      document.body.classList.remove('admin-dark-mode');
    }
  }, [themeMode]);

  // Toast Helper
  const toastIdPrefix = useId();
  const toastSequence = useRef(0);
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const addToast = useCallback((message, type = 'success') => {
    const id = `${toastIdPrefix}-${toastSequence.current++}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast, toastIdPrefix]);

  useEffect(() => {
    const paymentState = new URLSearchParams(window.location.search);
    const result = paymentState.get('payment');
    if (!result) return;

    const sessionId = paymentState.get('session_id');
    const finishPaymentReturn = async () => {
      if (result === 'success' && sessionId) {
        if (!authToken) return;
        const response = await fetch(`${API_URL}/api/payments/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ sessionId }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Payment verification failed.');
      }

      if (result === 'cancelled' && paymentState.get('demo') !== '1' && authToken && paymentState.get('booking_id')) {
        await fetch(`${API_URL}/api/payments/checkout-cancelled`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ bookingId: paymentState.get('booking_id') }),
        });
      }

      if (authToken) {
        const bookingsResponse = await fetch(`${API_URL}/api/bookings`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (bookingsResponse.ok) {
          const data = await bookingsResponse.json();
          setBookings(data.map((booking) => ({ ...booking, id: booking._id })));
        }
      }

      if (result === 'success' && paymentState.get('demo') === '1') {
        addToast('Demo payment completed. No money was charged.', 'success');
      } else if (result === 'success') {
        addToast('Payment verified. Your booking request has been sent.', 'success');
      } else if (result === 'cancelled' && paymentState.get('demo') === '1') {
        addToast('Demo checkout was cancelled. No money was charged.', 'info');
      } else if (result === 'cancelled') {
        addToast('Checkout was cancelled. You can retry payment from your bookings.', 'info');
      }
      else addToast(paymentState.get('reason') || 'Payment was not completed.', 'error');
    };

    finishPaymentReturn()
      .catch((error) => addToast(error.message || 'Unable to verify payment.', 'error'))
      .finally(() => {
        const cleanUrl = new URL(window.location.href);
        ['payment', 'session_id', 'booking_id', 'reason', 'demo'].forEach((key) => cleanUrl.searchParams.delete(key));
        window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
      });
  }, [authToken, addToast]);

  // --- CRUD ACTIONS FOR SERVICES ---
  const addService = async (newServiceData) => {
    try {
      const response = await fetch(`${API_URL}/api/services`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newServiceData),
      });

      if (!response.ok) {
        throw new Error('Failed to save service to database');
      }

      const savedService = await response.json();
      
      const serviceForState = {
        ...savedService,
        id: savedService._id || `SRV-${100 + services.length + 1}`,
      };

      setServices((prev) => [serviceForState, ...prev]);
      addToast(`Service "${serviceForState.name}" created successfully!`, 'success');
      return serviceForState;
    } catch (error) {
      console.error('Error adding service:', error);
      addToast(`Error: ${error.message}`, 'error');
      return null;
    }
  };

  const updateService = async (id, updatedFields) => {
    try {
      const service = services.find((item) => item.id === id || item._id === id);
      const serviceId = service?._id || id;
      if (authToken && serviceId && !String(serviceId).startsWith('SRV-')) {
        const response = await fetch(`${API_URL}/api/services/${serviceId}`, {
          method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(updatedFields),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not update service.');
        updatedFields = data;
      }
      setServices((prev) => prev.map((item) => (item.id === id || item._id === id ? { ...item, ...updatedFields } : item)));
      addToast('Service updated successfully!', 'success');
      return true;
    } catch (error) {
      addToast(`Error: ${error.message}`, 'error');
      return false;
    }
  };

  const deleteService = async (id) => {
    const target = services.find((s) => s.id === id || s._id === id);
    const serviceId = target?._id || id;
    try {
      if (authToken && serviceId && !String(serviceId).startsWith('SRV-')) {
        await fetch(`${API_URL}/api/services/${serviceId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } catch {
      // Ignore network error and update local state
    }
    setServices((prev) => prev.filter((item) => item.id !== id && item._id !== id));
    addToast(`Service "${target?.name || id}" deleted.`, 'info');
  };

  // --- HOSTED CHECKOUT (STRIPE / SSLCOMMERZ) ---
  const initiateOnlinePayment = async (payload) => {
    const intentRes = await fetch(`${API_URL}/api/payments/create-intent`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        currency: 'BDT',
        ...payload,
      }),
    });

    const intentData = await intentRes.json();
    if (!intentRes.ok) {
      throw new Error(intentData.error || 'Failed to initiate payment');
    }
    return intentData;
  };

  const confirmDemoPayment = async (sessionId) => {
    const response = await fetch(`${API_URL}/api/payments/confirm-demo`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ sessionId }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Payment could not be completed.');
    const updatedBooking = { ...data.booking, id: data.booking?._id || data.booking?.id };
    setBookings((previous) => previous.map((booking) => (
      booking.id === updatedBooking.id ? updatedBooking : booking
    )));
    addToast('Payment successful. Your reservation request has been sent.', 'success');
    return updatedBooking;
  };

  // --- CRUD ACTIONS FOR BOOKINGS ---
  const addBooking = async (bookingData) => {
    try {
      const response = await fetch(`${API_URL}/api/bookings`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ...bookingData,
          createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to create booking');
      }

      const savedBooking = await response.json();
      const bookingForState = { ...savedBooking, id: savedBooking._id };

      setBookings((prev) => [bookingForState, ...prev]);
      addToast('Reservation saved. Complete payment to confirm it.', 'info');
      return bookingForState;
    } catch (error) {
      console.error('Error adding booking:', error);
      addToast(`Error: ${error.message}`, 'error');
      throw error;
    }
  };

  const updateBookingStatus = async (id, newBookingStatus) => {
    try {
      const response = await fetch(`${API_URL}/api/bookings/${id}/status`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newBookingStatus })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update status');

      setBookings((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...data, id: data._id || data.id || item.id } : item
        )
      );
      addToast(`Booking status changed to ${newBookingStatus}.`, 'success');
    } catch (error) {
      console.error('Error updating booking status:', error);
      addToast(`Error: ${error.message}`, 'error');
    }
  };

  const updateBookingRefundStatus = async (id, refundStatus, refundReference = '') => {
    try {
      const response = await fetch(`${API_URL}/api/bookings/${id}/refund-status`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ refundStatus, refundReference }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not update refund status.');
      setBookings((previous) => previous.map((item) => item.id === id
        ? { ...item, ...data, id: data._id || data.id || id }
        : item));
      addToast(`Refund status updated to ${refundStatus}.`, 'success');
      return data;
    } catch (error) {
      addToast(error.message || 'Could not update refund status.', 'error');
      return null;
    }
  };

  const cancelBooking = async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/bookings/${id}/cancel`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not cancel this booking.');
      const cancelledBooking = { ...data, id: data._id || data.id || id };
      setBookings((previous) => previous.map((item) => (
        item.id === id ? { ...item, ...cancelledBooking } : item
      )));
      addToast(cancelledBooking.paymentStatus === 'Paid' ? 'Booking cancelled. No refund was issued.' : 'Booking cancelled.', 'info');
      return true;
    } catch (error) {
      console.error('Error cancelling booking:', error);
      addToast(`Error: ${error.message}`, 'error');
      return false;
    }
  };

  const deleteBooking = async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/bookings/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      if (!response.ok) throw new Error('Failed to delete booking');

      setBookings((prev) => prev.filter((item) => item.id !== id));
      addToast(`Booking removed.`, 'info');
    } catch (error) {
      console.error('Error deleting booking:', error);
      addToast(`Error: ${error.message}`, 'error');
    }
  };

  // --- CRUD ACTIONS FOR FEEDBACK ---
  const toggleFeedbackVisibility = (id) => {
    setFeedback((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newStatus = item.status === 'Displayed' ? 'Hidden' : 'Displayed';
          addToast(`Feedback visibility changed to ${newStatus}.`, 'info');
          return { ...item, status: newStatus };
        }
        return item;
      })
    );
  };

  const deleteFeedback = (id) => {
    setFeedback((prev) => prev.filter((item) => item.id !== id));
    addToast(`Feedback entry deleted.`, 'info');
  };

  // --- SETTINGS ACTIONS ---
  const updateSettings = (newSettings) => {
    setSettings(newSettings);
    addToast('Admin settings saved successfully!', 'success');
  };

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <AdminContext.Provider
      value={{
        services,
        bookings,
        feedback,
        settings,
        themeMode,
        setThemeMode,
        toggleTheme,
        isAdminAuthenticated,
        authToken,
        authUser,
        registerUser,
        loginUser,
        logoutUser,
        loginAdmin,
        logoutAdmin,
        currentView,
        setCurrentView,
        activeTab,
        setActiveTab,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
        publicCategoryFilter,
        setPublicCategoryFilter,
        toasts,
        addToast,
        removeToast,
        addService,
        updateService,
        deleteService,
        addBooking,
        initiateOnlinePayment,
        confirmDemoPayment,
        updateBookingStatus,
        updateBookingRefundStatus,
        cancelBooking,
        deleteBooking,
        toggleFeedbackVisibility,
        deleteFeedback,
        updateSettings
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

// Keep the provider and its matching context hook together for Fast Refresh.
// eslint-disable-next-line react-refresh/only-export-components
export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
