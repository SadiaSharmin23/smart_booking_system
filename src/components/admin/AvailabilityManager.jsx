import React, { useState, useEffect, useCallback } from 'react';
import { CalendarOff, Trash2, PlusCircle, AlertCircle } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import './AvailabilityManager.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const AvailabilityManager = () => {
  const { services = [], authToken } = useAdmin();
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const activeServiceId = selectedServiceId || services[0]?._id || services[0]?.id || '';
  const [blackoutDates, setBlackoutDates] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchAvailability = useCallback(async () => {
    if (!activeServiceId) return;
    try {
      const res = await fetch(`${API_URL}/api/services/${activeServiceId}/availability`);
      const data = await res.json();
      if (res.ok) {
        setBlackoutDates(data.blackoutDates || []);
      } else {
        setBlackoutDates([]);
      }
    } catch {
      setBlackoutDates([]);
    } finally {
      setLoading(false);
    }
  }, [activeServiceId]);

  useEffect(() => {
    if (!activeServiceId) return undefined;
    let active = true;
    fetch(`${API_URL}/api/services/${activeServiceId}/availability`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setBlackoutDates(data.blackoutDates || []);
      })
      .catch(() => {
        if (active) setBlackoutDates([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [activeServiceId]);

  const handleBlockDates = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!startDate || !endDate) {
      setError('Please select both start and end dates.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/services/${activeServiceId}/availability/block`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ startDate, endDate, reason: reason || 'Blocked by Admin' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to block dates.');
        return;
      }
      setSuccess('Blackout dates added successfully.');
      setStartDate('');
      setEndDate('');
      setReason('');
      fetchAvailability();
    } catch {
      setError('Network error while blocking dates.');
    }
  };

  const handleUnblock = async (blockId) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(
        `${API_URL}/api/services/${activeServiceId}/availability/block/${blockId}`,
        {
          method: 'DELETE',
          headers: {
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
        }
      );
      if (res.ok) {
        setSuccess('Blackout period removed.');
        fetchAvailability();
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to remove blackout.');
      }
    } catch {
      setError('Network error while removing blackout.');
    }
  };

  return (
    <div className="availability-manager-card">
      <div className="availability-header">
        <div>
          <h3>
            <CalendarOff size={18} /> Availability &amp; Blackout Dates
          </h3>
          <p>Block unavailable dates for any service (with automatic overlap checks).</p>
        </div>
        <select
          className="availability-select"
          value={activeServiceId}
          onChange={(e) => setSelectedServiceId(e.target.value)}
        >
          {services.map((s) => (
            <option key={s._id || s.id} value={s._id || s.id}>
              {s.name || s.title}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="availability-alert error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {success && <div className="availability-alert success">{success}</div>}

      <form className="availability-form" onSubmit={handleBlockDates}>
        <div className="avail-field">
          <label>Start Date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </div>
        <div className="avail-field">
          <label>End Date</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
        </div>
        <div className="avail-field avail-reason">
          <label>Reason (Optional)</label>
          <input
            type="text"
            placeholder="e.g. Maintenance or Holiday"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary avail-submit-btn">
          <PlusCircle size={16} />
          <span>Block Dates</span>
        </button>
      </form>

      <div className="availability-list">
        <h4>Active Blackout Periods</h4>
        {loading ? (
          <p className="avail-muted">Loading availability...</p>
        ) : blackoutDates.length === 0 ? (
          <p className="avail-muted">No blackout dates set for this service.</p>
        ) : (
          <div className="avail-items">
            {blackoutDates.map((b) => (
              <div key={b._id} className="avail-item">
                <div>
                  <strong>
                    {new Date(b.startDate).toLocaleDateString()} —{' '}
                    {new Date(b.endDate).toLocaleDateString()}
                  </strong>
                  <span>{b.reason || 'Blocked by Admin'}</span>
                </div>
                <button
                  type="button"
                  className="avail-delete-btn"
                  onClick={() => handleUnblock(b._id)}
                  title="Remove Blackout"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AvailabilityManager;
