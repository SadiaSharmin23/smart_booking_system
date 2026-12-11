import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import './CustomDatePicker.css';

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const toYMD = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const CustomDatePicker = ({ value, onChange, blackoutDates = [], hasError = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const initialDate = value ? new Date(value) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const todayYMD = toYMD(new Date());

  const getBlockedReason = (ymd) => {
    const target = new Date(`${ymd}T00:00:00`);
    const found = blackoutDates.find((b) => {
      const start = new Date(b.startDate);
      const end = new Date(b.endDate);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return target >= start && target <= end;
    });
    return found ? found.reason || 'Blocked by Admin' : null;
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i += 1) {
    cells.push(<span key={`empty-${i}`} className="cdp-empty" />);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const ymd = toYMD(new Date(viewYear, viewMonth, day));
    const isPast = ymd < todayYMD;
    const blockedReason = getBlockedReason(ymd);
    const isDisabled = isPast || !!blockedReason;
    const isSelected = value === ymd;

    cells.push(
      <button
        key={ymd}
        type="button"
        disabled={isDisabled}
        title={
          blockedReason
            ? `Unavailable (${blockedReason})`
            : isPast
            ? 'Past date'
            : ymd
        }
        className={`cdp-day ${isSelected ? 'selected' : ''} ${
          blockedReason ? 'blocked' : ''
        } ${isPast ? 'past' : ''}`}
        onClick={() => {
          onChange(ymd);
          setIsOpen(false);
        }}
      >
        {day}
      </button>
    );
  }

  return (
    <div className="cdp-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className={`cdp-trigger form-control ${hasError ? 'is-invalid' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <Calendar size={17} className="cdp-icon" />
        <span className={value ? 'cdp-val' : 'cdp-placeholder'}>
          {value || 'Select booking date'}
        </span>
      </button>

      {isOpen && (
        <div className="cdp-popover">
          <div className="cdp-header">
            <button type="button" className="cdp-nav-btn" onClick={handlePrevMonth}>
              <ChevronLeft size={16} />
            </button>
            <span className="cdp-month-label">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" className="cdp-nav-btn" onClick={handleNextMonth}>
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="cdp-weekdays">
            {DAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="cdp-grid">{cells}</div>
        </div>
      )}
    </div>
  );
};

export default CustomDatePicker;
