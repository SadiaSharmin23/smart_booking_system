import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import './CtaBanner.css';

const CtaBanner = () => {
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="cta-banner-section">
      <div className="cta-banner-container">
        <div className="cta-banner-card">
          <div className="cta-badge">
            <Sparkles size={14} />
            <span>Instant &amp; Hassle-Free</span>
          </div>
          <h2 className="cta-title">Ready to book smarter?</h2>
          <p className="cta-subtitle">
            Join thousands of users managing their restaurant, hotel, doctor, and event bookings in one place.
          </p>
          <div className="cta-actions">
            <button
              type="button"
              className="btn cta-btn-primary"
              onClick={() => scrollToSection('services')}
            >
              <span>Browse Services</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="btn cta-btn-secondary"
              onClick={() => scrollToSection('contact')}
            >
              Contact Us
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaBanner;
