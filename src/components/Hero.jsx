import React, { useState } from 'react';
import { useAdmin } from '../context/AdminContext';
import { Search, Calendar, LayoutGrid, ArrowRight, Users, Star, ShieldCheck } from 'lucide-react';
import './Hero.css';

const CATEGORIES = ['All', 'Restaurant', 'Hotel', 'Doctor', 'Resort', 'Flight', 'Events'];

const Hero = () => {
  const { setPublicCategoryFilter } = useAdmin();
  const [category, setCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [date, setDate] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    setPublicCategoryFilter(category);
    const servicesSection = document.getElementById('services');
    if (servicesSection) {
      servicesSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <main className="hero-banner-section" id="home">
      <div className="hero-banner-overlay" />
      <div className="hero-banner-container">
        <div className="hero-banner-content">
          <div className="hero-banner-pill">
            <span>⚡ Book Smarter. Live Better.</span>
          </div>

          <h1 className="hero-banner-title">
            Scheduling made <br />
            <span className="text-gradient">Effortless &amp; Smart</span>
          </h1>

          <p className="hero-banner-subtitle">
            The ultimate platform to manage your appointments, automate reminders,
            and grow your business without the manual overhead. Experience the
            future of booking today.
          </p>

          <form className="hero-search-bar" onSubmit={handleSearch}>
            <div className="hero-search-field">
              <LayoutGrid size={17} className="hero-field-icon" />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Select Category"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'Select Category' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="hero-search-divider" />

            <div className="hero-search-field hero-search-input-wrap">
              <Search size={17} className="hero-field-icon" />
              <input
                type="text"
                placeholder="Search services..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="hero-search-divider" />

            <div className="hero-search-field">
              <Calendar size={17} className="hero-field-icon" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Select Date"
              />
            </div>

            <button type="submit" className="btn btn-primary hero-search-btn">
              <span>Search</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="hero-banner-stats">
            <div className="hero-stat-item">
              <div className="hero-stat-icon">
                <Users size={18} />
              </div>
              <div>
                <strong>10k+</strong>
                <span>Active Users</span>
              </div>
            </div>

            <div className="hero-stat-item">
              <div className="hero-stat-icon star">
                <Star size={18} fill="currentColor" />
              </div>
              <div>
                <strong>4.9/5</strong>
                <span>Average Rating</span>
              </div>
            </div>

            <div className="hero-stat-item">
              <div className="hero-stat-icon shield">
                <ShieldCheck size={18} />
              </div>
              <div>
                <strong>99.9%</strong>
                <span>Uptime SLA</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Hero;

/*
// ============================================================================
// PREVIOUS HERO (SAVED FOR REVERT IF NEEDED)
// ============================================================================
const OldHero = () => {
  return (
    <main className="hero-section" id="home">
      <div className="hero-container">
        <div className="hero-content">
          <h1 className="hero-title animate-fade-in-up delay-1">
            Scheduling made <br />
            <span className="text-gradient">Effortless & Smart</span>
          </h1>
          <p className="hero-subtitle animate-fade-in-up delay-2">
            The ultimate platform to manage your appointments, automate reminders,
            and grow your business without the manual overhead. Experience the
            future of booking today.
          </p>
          <div className="hero-cta animate-fade-in-up delay-3">
            <button className="btn btn-primary large">
              Sell all services
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
*/
