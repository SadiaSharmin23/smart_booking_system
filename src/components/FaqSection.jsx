import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import './FaqSection.css';

const FAQS = [
  {
    question: 'How do I book a service on SmartBooking?',
    answer:
      'Sign in to your account, browse or search for any service, click "Book Now", choose your preferred date and time slot, and confirm your booking in seconds.',
  },
  {
    question: 'Can I cancel or reschedule my booking?',
    answer:
      'Yes! You can cancel or manage your upcoming bookings directly from your account, or reach out to our 24/7 support team for quick assistance.',
  },
  {
    question: 'Are my payments and personal details secure?',
    answer:
      'Absolutely. All transactions are processed over encrypted connections, and your personal information is protected with industry-standard security.',
  },
  {
    question: 'Will I receive a confirmation after booking?',
    answer:
      'Yes, you receive an instant booking confirmation along with automated email and SMS reminders before your scheduled time.',
  },
];

const FaqSection = () => {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleFaq = (index) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section className="faq-section" id="faq">
      <div className="faq-container">
        <div className="faq-header">
          <span className="faq-eyebrow">FAQ</span>
          <h2 className="faq-title">Frequently Asked Questions</h2>
          <p className="faq-subtitle">
            Quick answers to common questions about booking, payments, and support
          </p>
        </div>

        <div className="faq-list">
          {FAQS.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={item.question} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-question-btn"
                  onClick={() => toggleFaq(index)}
                  aria-expanded={isOpen}
                >
                  <span>{item.question}</span>
                  <ChevronDown size={18} className={`faq-chevron ${isOpen ? 'rotated' : ''}`} />
                </button>
                {isOpen && <div className="faq-answer">{item.answer}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FaqSection;
