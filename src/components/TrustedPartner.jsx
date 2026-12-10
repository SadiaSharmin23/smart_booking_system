import React from 'react';
import {
  Zap,
  ShieldCheck,
  Bell,
  CreditCard,
  Award,
  Headphones,
  ArrowRight,
} from 'lucide-react';
import './TrustedPartner.css';

const PARTNER_FEATURES = [
  {
    icon: Zap,
    color: 'blue',
    title: 'Real-Time Booking',
    description: 'Book instantly with real-time availability.',
  },
  {
    icon: ShieldCheck,
    color: 'sky',
    title: 'Secure & Reliable',
    description: 'Your data and payments are always safe.',
  },
  {
    icon: Bell,
    color: 'purple',
    title: 'Instant Notifications',
    description: 'Get email & SMS updates on your bookings.',
  },
  {
    icon: CreditCard,
    color: 'indigo',
    title: 'Easy Payments',
    description: 'Multiple payment options with secure checkout.',
  },
  {
    icon: Award,
    color: 'amber',
    title: 'Verified Providers',
    description: 'Trusted & quality-checked service partners.',
  },
  {
    icon: Headphones,
    color: 'violet',
    title: '24/7 Support',
    description: "We're here to help anytime, anywhere.",
  },
];

const TrustedPartner = () => {
  const scrollToServices = () => {
    const el = document.getElementById('services');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="trusted-section">
      <div className="trusted-container">
        <div className="trusted-left">
          <span className="trusted-eyebrow">Why Choose Us?</span>
          <h2 className="trusted-title">
            Your Trusted <br />
            Booking Partner
          </h2>
          <p className="trusted-subtitle">
            We make booking simple, secure, and seamless with powerful features designed for you.
          </p>
          <button type="button" className="btn btn-primary trusted-cta" onClick={scrollToServices}>
            <span>Explore Features</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="trusted-right-grid">
          {PARTNER_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="trusted-card">
                <div className={`trusted-icon-box icon-${item.color}`}>
                  <Icon size={26} />
                </div>
                <div className="trusted-card-body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default TrustedPartner;
