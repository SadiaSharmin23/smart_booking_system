import React from 'react';
import { Zap, ShieldCheck, CreditCard, Headphones } from 'lucide-react';
import './WhyChooseUs.css';

const FEATURES = [
  {
    icon: Zap,
    title: 'Instant Confirmation',
    description: 'Lock in your reservation immediately with real-time slot availability and zero waiting.',
    badge: '< 2s Booking',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Providers',
    description: 'Every restaurant, clinic, hotel, and event partner is vetted for quality and reliability.',
    badge: '100% Vetted',
  },
  {
    icon: CreditCard,
    title: 'Secure Payments',
    description: 'Encrypted checkout with transparent pricing and no hidden fees at any step.',
    badge: '256-bit SSL',
  },
  {
    icon: Headphones,
    title: '24/7 Support',
    description: 'Dedicated customer care ready to help you reschedule, cancel, or modify anytime.',
    badge: 'Always Online',
  },
];

const WhyChooseUs = () => {
  return (
    <section className="why-section">
      <div className="why-container">
        <div className="why-header">
          <span className="why-eyebrow">Why SmartBooking</span>
          <h2 className="why-title">Built for speed, trust, and simplicity</h2>
          <p className="why-subtitle">
            Everything you need to discover, book, and manage appointments without the friction
          </p>
        </div>

        <div className="why-grid">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="why-card">
                <div className="why-card-top">
                  <div className="why-icon-wrap">
                    <Icon size={22} />
                  </div>
                  <span className="why-badge">{feat.badge}</span>
                </div>
                <h3 className="why-card-title">{feat.title}</h3>
                <p className="why-card-desc">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default WhyChooseUs;
