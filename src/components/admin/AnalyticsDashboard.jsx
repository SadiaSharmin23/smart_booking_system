import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { useAdmin } from '../../context/AdminContext';
import './AnalyticsDashboard.css';

const STATUS_COLORS = {
  Confirmed: '#10b981',
  Pending: '#f59e0b',
  Completed: '#4f46e5',
  Cancelled: '#ef4444',
};

const AnalyticsDashboard = () => {
  const { bookings = [], services = [] } = useAdmin();

  const stats = useMemo(() => {
    const totalBookings = bookings.length;
    const statusMap = bookings.reduce((acc, b) => {
      const status = b.status || 'Pending';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});

    const statusData = Object.entries(statusMap).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name] || '#64748b',
    }));

    const totalCapacity = services.reduce(
      (sum, s) => sum + (Number(s.availableSeats) || 10),
      0
    );
    const activeBookings = bookings.filter((b) => b.status !== 'Cancelled').length;
    const utilisation =
      totalCapacity > 0
        ? Math.min(100, Math.round((activeBookings / totalCapacity) * 100))
        : 0;

    const serviceCountsMap = bookings.reduce((acc, b) => {
      const name = b.serviceName || b.serviceTitle || 'Other';
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {});

    const serviceData = Object.entries(serviceCountsMap)
      .map(([name, count]) => ({
        name: name.length > 16 ? `${name.slice(0, 14)}…` : name,
        bookings: count,
      }))
      .slice(0, 8);

    return {
      totalBookings,
      activeBookings,
      utilisation,
      statusData,
      serviceData,
    };
  }, [bookings, services]);

  return (
    <div className="analytics-dashboard">
      <div className="analytics-kpi-grid">
        <div className="analytics-kpi-card">
          <span className="kpi-label">Total Bookings</span>
          <strong className="kpi-value">{stats.totalBookings}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="kpi-label">Active Bookings</span>
          <strong className="kpi-value">{stats.activeBookings}</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="kpi-label">Capacity Utilisation</span>
          <strong className="kpi-value">{stats.utilisation}%</strong>
        </div>
        <div className="analytics-kpi-card">
          <span className="kpi-label">Active Services</span>
          <strong className="kpi-value">{services.length}</strong>
        </div>
      </div>

      <div className="analytics-charts-grid">
        <div className="analytics-chart-card">
          <h3>Bookings by Service</h3>
          {stats.serviceData.length === 0 ? (
            <p className="analytics-empty">No booking data available yet.</p>
          ) : (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={stats.serviceData} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="bookings" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="analytics-chart-card">
          <h3>Booking Status Breakdown</h3>
          {stats.statusData.length === 0 ? (
            <p className="analytics-empty">No status data available yet.</p>
          ) : (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={stats.statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {stats.statusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
