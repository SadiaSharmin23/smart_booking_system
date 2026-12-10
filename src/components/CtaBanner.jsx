import React from 'react';
import { Gift, ArrowRight } from 'lucide-react';
import './CtaBanner.css';

const CtaBanner = () => {
  const scrollToServices = () => {
    const el = document.getElementById('services');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="cta-banner-section">
      <div className="cta-banner-container">
        <div className="cta-offer-card">
          <div className="cta-offer-left">
            <div className="cta-gift-box">
              <Gift size={36} />
            </div>
            <div className="cta-offer-text">
              <span className="cta-offer-pill">Special Offer</span>
              <h2 className="cta-offer-title">
                Get <span className="cta-offer-highlight">20% OFF</span> on your first booking!
              </h2>
              <p className="cta-offer-subtitle">
                Book now and enjoy exclusive discounts on all services.
              </p>
            </div>
          </div>

          <button type="button" className="cta-offer-btn" onClick={scrollToServices}>
            <span>Claim Offer</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default CtaBanner;
