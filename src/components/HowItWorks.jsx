import React from 'react';
import { Search, CalendarCheck, CreditCard, CheckCircle2, ArrowRight } from 'lucide-react';
import './HowItWorks.css';

const STEPS = [
  {
    step: '1',
    title: 'Search Services',
    description: 'Find what you need',
    icon: Search,
    color: 'indigo',
  },
  {
    step: '2',
    title: 'Select Date & Time',
    description: 'Choose your slot',
    icon: CalendarCheck,
    color: 'purple',
  },
  {
    step: '3',
    title: 'Make Payment',
    description: 'Secure & easy',
    icon: CreditCard,
    color: 'blue',
  },
  {
    step: '4',
    title: 'Get Confirmation',
    description: 'Via email & SMS',
    icon: CheckCircle2,
    color: 'sky',
  },
];

const HowItWorks = () => {
  return (
    <section className="how-it-works-section" id="how-it-works">
      <div className="how-it-works-container">
        <div className="how-it-works-header">
          <span className="how-eyebrow">How It Works</span>
          <h2 className="how-title">Simple Steps to Book</h2>
          <p className="how-subtitle">
            Get started in just a few clicks and enjoy a seamless booking experience.
          </p>
        </div>

        <div className="how-steps-row">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <React.Fragment key={item.step}>
                <div className="how-step-item">
                  <div className="how-circle-wrap">
                    <span className="how-step-num">{item.step}</span>
                    <div className={`how-circle-icon circle-${item.color}`}>
                      <Icon size={24} />
                    </div>
                  </div>
                  <h3 className="how-step-title">{item.title}</h3>
                  <p className="how-step-desc">{item.description}</p>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className="how-step-arrow" aria-hidden="true">
                    <ArrowRight size={20} />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
