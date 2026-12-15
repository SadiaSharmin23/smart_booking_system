import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Label,
} from 'recharts';
import { Activity, CalendarDays, CircleCheck, Layers3, Clock3 } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import './AnalyticsDashboard.css';

const STATUS_COLORS = {
  Pending: '#f59e0b',
  Approved: '#6366f1',
  Confirmed: '#10b981',
  Completed: '#0ea5e9',
  Cancelled: '#94a3b8',
  Rejected: '#ef4444',
};

const AnalyticsDashboard = () => {
  const { bookings = [], services = [] } = useAdmin();

  const stats = useMemo(() => {
    const statusMap = bookings.reduce((acc, booking) => {
      const status = booking.bookingStatus || booking.status || 'Pending';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const statusData = Object.entries(statusMap)
      .map(([name, value]) => ({
        name,
        value,
        color: STATUS_COLORS[name] || '#64748b',
      }))
      .sort((a, b) => (STATUS_COLORS[a.name] ? 0 : 1) - (STATUS_COLORS[b.name] ? 0 : 1));

    const serviceCounts = bookings.reduce((acc, booking) => {
      const name = booking.serviceName || booking.serviceTitle || 'Other';
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {});

    const serviceData = Object.entries(serviceCounts)
      .map(([name, count]) => ({ name, bookings: count }))
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 6);
    const maxServiceBookings = Math.max(...serviceData.map((service) => service.bookings), 1);
    const rankedServiceData = serviceData.map((service) => ({
      ...service,
      percent: Math.max(8, Math.round((service.bookings / maxServiceBookings) * 100)),
    }));

    const sessions = new Map();
    bookings.forEach((booking) => {
      const status = booking.bookingStatus || booking.status || 'Pending';
      if (['Cancelled', 'Rejected'].includes(status) || !booking.bookingDate) return;
      const service = services.find((item) =>
        String(item._id || item.id) === String(booking.serviceId) || item.name === booking.serviceName
      );
      const capacity = Number(service?.availableSeats);
      if (!service || !Number.isFinite(capacity) || capacity <= 0) return;
      const serviceKey = String(service._id || service.id || service.name);
      const sessionKey = `${serviceKey}:${booking.bookingDate}`;
      const session = sessions.get(sessionKey) || { capacity, reserved: 0 };
      session.reserved += Number(booking.seats) || 0;
      sessions.set(sessionKey, session);
    });
    const sessionTotals = [...sessions.values()].reduce(
      (totals, session) => ({ capacity: totals.capacity + session.capacity, reserved: totals.reserved + session.reserved }),
      { capacity: 0, reserved: 0 }
    );
    const seatUtilisation = sessionTotals.capacity
      ? Math.round((sessionTotals.reserved / sessionTotals.capacity) * 100)
      : null;

    return {
      totalBookings: bookings.length,
      pendingBookings: statusMap.Pending || 0,
      confirmedBookings: (statusMap.Confirmed || 0) + (statusMap.Approved || 0),
      seatUtilisation,
      statusData,
      serviceData: rankedServiceData,
    };
  }, [bookings, services]);

  const kpis = [
    { label: 'Total reservations', value: stats.totalBookings, detail: 'All time', icon: CalendarDays, tone: 'indigo' },
    { label: 'Awaiting review', value: stats.pendingBookings, detail: 'Pending requests', icon: Clock3, tone: 'amber' },
    { label: 'Approved bookings', value: stats.confirmedBookings, detail: 'Confirmed and approved', icon: CircleCheck, tone: 'green' },
    { label: 'Seat utilisation', value: stats.seatUtilisation === null ? '—' : `${stats.seatUtilisation}%`, detail: stats.seatUtilisation === null ? 'Add service capacity to track' : stats.seatUtilisation > 100 ? 'Reservations exceed listed capacity' : 'Reserved seats / listed capacity', icon: Layers3, tone: 'blue' },
  ];

  return (
    <section className="analytics-dashboard" aria-labelledby="analytics-title">
      <div className="analytics-section-heading">
        <div>
          <span className="analytics-eyebrow"><Activity size={14} /> PERFORMANCE</span>
          <h2 id="analytics-title">Analytics overview</h2>
          <p>A clear view of booking activity across your services.</p>
        </div>
        <span className="analytics-period"><span /> All time</span>
      </div>

      <div className="analytics-kpi-grid">
        {kpis.map(({ label, value, detail, icon: Icon, tone }) => (
          <article className={`analytics-kpi-card kpi-${tone}`} key={label}>
            <div className="analytics-kpi-top">
              <span className="kpi-label">{label}</span>
              <span className="kpi-icon"><Icon size={17} /></span>
            </div>
            <strong className="kpi-value">{value}</strong>
            <span className="kpi-detail">{detail}</span>
          </article>
        ))}
      </div>

      <div className="analytics-charts-grid">
        <article className="analytics-chart-card service-analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Bookings by service</h3>
              <p>Top 6 services ranked by reservation volume</p>
            </div>
            <span className="analytics-chart-total">{stats.totalBookings} <small>total</small></span>
          </div>
          {stats.serviceData.length === 0 ? (
            <div className="analytics-empty-state">
              <span className="analytics-empty-icon"><CalendarDays size={20} /></span>
              <strong>No booking activity yet</strong>
              <p>Service performance will appear here as customers book.</p>
            </div>
          ) : (
            <div className="service-rank-list">
              {stats.serviceData.map((service, index) => (
                <div className="service-rank-row" key={service.name}>
                  <span className="service-rank-number">{String(index + 1).padStart(2, '0')}</span>
                  <div className="service-rank-main">
                    <div className="service-rank-meta"><span title={service.name}>{service.name}</span><strong>{service.bookings}</strong></div>
                    <div className="service-rank-track"><span style={{ width: `${service.percent}%` }} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="analytics-chart-card status-analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Booking status</h3>
              <p>How reservations are progressing</p>
            </div>
          </div>
          {stats.statusData.length === 0 ? (
            <div className="analytics-empty-state status-empty-state">
              <span className="analytics-empty-icon"><Activity size={20} /></span>
              <strong>Status breakdown is empty</strong>
              <p>Statuses appear here after the first reservation.</p>
            </div>
          ) : (
            <div className="status-chart-layout">
              <div className="analytics-donut-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={82} paddingAngle={3} stroke="none">
                      {stats.statusData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                      <Label value={stats.totalBookings} position="center" className="donut-total" />
                    </Pie>
                    <Tooltip contentStyle={{ border: '1px solid #e6eaf2', borderRadius: 12, boxShadow: '0 10px 24px rgba(28,39,76,.1)' }} />
                  </PieChart>
                </ResponsiveContainer>
                <span className="donut-caption">Bookings</span>
              </div>
              <div className="status-legend-list">
                {stats.statusData.map((item) => (
                  <div className="status-legend-row" key={item.name}>
                    <span className="status-legend-name"><i style={{ backgroundColor: item.color }} />{item.name}</span>
                    <strong>{item.value}</strong>
                    <small>{Math.round((item.value / stats.totalBookings) * 100)}%</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      </div>
    </section>
  );
};

export default AnalyticsDashboard;
