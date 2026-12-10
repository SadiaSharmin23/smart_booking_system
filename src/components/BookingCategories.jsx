import React from 'react';
import { useAdmin } from '../context/AdminContext';
import { Utensils, Bed, Stethoscope, Sun, Plane, Ticket, ArrowRight } from 'lucide-react';
import './BookingCategories.css';

const categories = [
  { id: 1, title: 'Restaurant', icon: Utensils, color: 'orange', description: 'Book a table' },
  { id: 2, title: 'Hotel', icon: Bed, color: 'blue', description: 'Find a room' },
  { id: 3, title: 'Doctor', icon: Stethoscope, color: 'green', description: 'Schedule visit' },
  { id: 4, title: 'Resort', icon: Sun, color: 'yellow', description: 'Holiday packages' },
  { id: 5, title: 'Flight', icon: Plane, color: 'purple', description: 'Book tickets' },
  { id: 6, title: 'Events', icon: Ticket, color: 'pink', description: 'Shows & concerts' },
];

const BookingCategories = () => {
  const { services, publicCategoryFilter, setPublicCategoryFilter } = useAdmin();

  const handleCategoryClick = (categoryTitle) => {
    setPublicCategoryFilter(categoryTitle);
    const servicesSection = document.getElementById('services');
    if (servicesSection) {
      servicesSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="categories-section">
      <div className="categories-container">
        <div className="categories-header">
          <span className="categories-eyebrow">Browse Categories</span>
          <h2 className="categories-title">What are you looking for?</h2>
          <p className="categories-subtitle">Discover and book from our wide range of verified services</p>
        </div>

        <div className="categories-grid">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const count = services.filter((s) => s.category === cat.title).length;
            const isActive = publicCategoryFilter === cat.title;

            return (
              <div
                key={cat.id}
                className={`category-card ${isActive ? 'active' : ''}`}
                onClick={() => handleCategoryClick(cat.title)}
              >
                <div className={`icon-container bg-${cat.color}-light`}>
                  <Icon className={`category-icon text-${cat.color}`} />
                </div>
                <h3 className="category-name">{cat.title}</h3>
                <p className="category-desc">{cat.description}</p>
                <div className="category-meta">
                  <span className="category-count">
                    {count} {count === 1 ? 'Service' : 'Services'}
                  </span>
                  <ArrowRight size={14} className="category-arrow" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BookingCategories;
