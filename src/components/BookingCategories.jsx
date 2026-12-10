import React from 'react';
import { useAdmin } from '../context/AdminContext';
import { Utensils, Bed, Sun, Plane, Ticket, Heart, ArrowRight } from 'lucide-react';
import './BookingCategories.css';

const categories = [
  {
    id: 1,
    title: 'Restaurant',
    label: 'Restaurants',
    icon: Utensils,
    description: 'Book a table now',
    image:
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 2,
    title: 'Hotel',
    label: 'Hotels',
    icon: Bed,
    description: 'Stay in comfort',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 3,
    title: 'Resort',
    label: 'Resorts',
    icon: Sun,
    description: 'Relax & Unwind',
    image:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 4,
    title: 'Flight',
    label: 'Flights',
    icon: Plane,
    description: 'Fly with ease',
    image:
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 5,
    title: 'Events',
    label: 'Events',
    icon: Ticket,
    description: 'Be a part of the moment',
    image:
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80',
  },
];

const BookingCategories = () => {
  const { publicCategoryFilter, setPublicCategoryFilter } = useAdmin();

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
        <div className="categories-header-row">
          <div>
            <h2 className="categories-title">Explore Our Services</h2>
            <p className="categories-subtitle">
              Find and book a wide range of services tailored for your needs.
            </p>
          </div>
          <button
            type="button"
            className="categories-view-all"
            onClick={() => handleCategoryClick('All')}
          >
            <span>View All Services</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="categories-photo-grid">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = publicCategoryFilter === cat.title;

            return (
              <div
                key={cat.id}
                className={`category-photo-card ${isActive ? 'active' : ''}`}
                onClick={() => handleCategoryClick(cat.title)}
              >
                <img src={cat.image} alt={cat.label} className="category-bg-img" />
                <div className="category-photo-overlay" />

                <span className="category-heart-btn" aria-hidden="true">
                  <Heart size={15} />
                </span>

                <div className="category-photo-content">
                  <span className="category-pill-badge">
                    <Icon size={14} />
                    <span>{cat.label}</span>
                  </span>
                  <p className="category-photo-desc">
                    {cat.description} <ArrowRight size={13} />
                  </p>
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
