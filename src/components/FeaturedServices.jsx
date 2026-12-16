import React, { useState } from 'react';
import { useAdmin } from '../context/AdminContext';
import { formatBDT } from '../utils/formatters';
import PublicBookingModal from './PublicBookingModal';
import AuthModal from './AuthModal';
import { Star, MapPin, ChevronRight, Search } from 'lucide-react';
import './FeaturedServices.css';

const FILTER_CATEGORIES = ['All', 'Restaurant', 'Hotel', 'Resort', 'Flight', 'Events'];
const normalizeCategory = (category) => (category || '').trim().toLowerCase();

const FeaturedServices = () => {
  const { services, publicCategoryFilter, setPublicCategoryFilter, authUser } = useAdmin();
  const [selectedService, setSelectedService] = useState(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleBookClick = (service) => {
    if (!authUser) {
      setIsAuthOpen(true);
      return;
    }
    setSelectedService(service);
  };

  const filteredServices = services.filter((s) => {
    const matchesCategory =
      publicCategoryFilter === 'All' ||
      normalizeCategory(s.category) === normalizeCategory(publicCategoryFilter);
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      (s.name || s.title || '').toLowerCase().includes(query) ||
      (s.location || '').toLowerCase().includes(query) ||
      (s.category || '').toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="services-section" id="services">
      <div className="services-container">
        <div className="services-header">
          <div>
            <h2 className="services-title">
              {publicCategoryFilter === 'All' ? 'Featured Services' : `Available ${publicCategoryFilter}s`}
            </h2>
            <p className="services-subtitle">
              {publicCategoryFilter === 'All' ? 'Handpicked recommendations just for you' : `Browse our selection of ${publicCategoryFilter.toLowerCase()}s`}
            </p>
          </div>
          {publicCategoryFilter !== 'All' ? (
            <button className="btn btn-outline" onClick={() => setPublicCategoryFilter('All')}>
              Clear Filter
            </button>
          ) : (
            <button className="btn btn-outline view-all-btn">
              View All <ChevronRight size={18} />
            </button>
          )}
        </div>

        <div className="services-controls">
          <div className="filter-pills">
            {FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${publicCategoryFilter === cat ? 'active' : ''}`}
                onClick={() => setPublicCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="services-search-box">
            <Search size={16} className="search-box-icon" />
            <input
              type="text"
              placeholder="Search services or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="services-grid">
          {filteredServices.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem 0' }}>
              <h3>No {publicCategoryFilter}s currently available.</h3>
              <p>Please check back later or clear the filter to see other services.</p>
            </div>
          ) : (
            filteredServices.map((service) => (
            <div key={service.id} className="service-card group">
              <div className="service-image-container">
                <img
                  src={service.imageUrl || service.image || 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80'}
                  alt={service.name || service.title}
                  className="service-image"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80';
                  }}
                />
                <div className="service-badge">
                  <Star className="star-icon" size={14} fill="currentColor" />
                  <span>{service.rating || 4.9} ({service.reviews || 120})</span>
                </div>
                <div className="category-tag text-indigo bg-indigo-light">
                  {service.category}
                </div>
              </div>

              <div className="service-content">
                <h3 className="service-title">{service.name || service.title}</h3>

                <div className="service-details">
                  <div className="detail-item">
                    <MapPin size={16} />
                    <span>{service.location}</span>
                  </div>
                </div>

                <div className="service-footer">
                  <div className="service-price">
                    <span className="price-amount">{formatBDT(service.price)}</span>
                    <span className="price-unit">{service.duration ? `/${service.duration}` : ''}</span>
                  </div>
                  <button
                    className="btn btn-primary book-btn"
                    onClick={() => handleBookClick(service)}
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </div>
            ))
          )}
        </div>
      </div>

      {selectedService && (
        <PublicBookingModal
          service={selectedService}
          isOpen={!!selectedService}
          onClose={() => setSelectedService(null)}
        />
      )}

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </section>
  );
};

export default FeaturedServices;
