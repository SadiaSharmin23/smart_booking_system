import React from 'react';
import { Search, CalendarCheck, CheckCircle2 } from 'lucide-react';
import './HowItWorks.css';

const STEPS = [
  {
    step: '01',
    title: 'Choose a Service',
    description:
      'Browse verified restaurants, doctors, hotels, resorts, and events tailored to your needs.',
    icon: Search,
    tag: '500+ Providers',
  },
  {
    step: '02',
    title: 'Pick Date & Time',
    description:
      'Check real-time availability and select the time slot that fits your schedule.',
    icon: CalendarCheck,
    tag: 'Live Slots',
  },
  {
    step: '03',
    title: 'Confirm & Relax',
    description:
      'Get instant booking confirmation with automated email and SMS reminders.',
    icon: CheckCircle2,
    tag: 'Instant Alerts',
  },
];

const HowItWorks = () => {
  return (
    <section className="how-it-works-section" id="how-it-works">
      <div className="how-it-works-container">
        <div className="how-it-works-header">
          <span className="how-eyebrow">Simple Process</span>
          <h2 className="how-title">How SmartBooking Works</h2>
          <p className="how-subtitle">
            Book your next appointment or reservation in three effortless steps
          </p>
        </div>

        <div className="how-grid-wrapper">
          <div className="how-connector-line" aria-hidden="true" />
          <div className="how-grid">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="how-card">
                  <div className="how-card-top">
                    <div className="how-icon-box">
                      <Icon size={22} />
                    </div>
                    <span className="how-step-badge">Step {item.step}</span>
                  </div>
                  <h3 className="how-card-title">{item.title}</h3>
                  <p className="how-card-desc">{item.description}</p>
                  <div className="how-card-footer">
                    <span className="how-tag-pill">{item.tag}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
