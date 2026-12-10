import React, { useState } from 'react';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from 'lucide-react';
import './Contact.css';

const Contact = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setFormData({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <section className="contact-section" id="contact">
      <div className="contact-container">
        <div className="contact-header">
          <span className="section-eyebrow">Get in Touch</span>
          <h2 className="contact-title">We’re here to help</h2>
          <p className="contact-subtitle">
            Have questions about a booking, partnership, or enterprise plan? Reach out to our team.
          </p>
        </div>

        <div className="contact-grid">
          <div className="contact-info-list">
            <div className="contact-info-card">
              <div className="contact-icon-wrap">
                <Mail size={20} />
              </div>
              <div>
                <h4>Email Us</h4>
                <p>support@smartbooking.com</p>
              </div>
            </div>

            <div className="contact-info-card">
              <div className="contact-icon-wrap">
                <Phone size={20} />
              </div>
              <div>
                <h4>Call Us</h4>
                <p>+880 1700-000000</p>
              </div>
            </div>

            <div className="contact-info-card">
              <div className="contact-icon-wrap">
                <MapPin size={20} />
              </div>
              <div>
                <h4>Office</h4>
                <p>Gulshan-2, Dhaka 1212, Bangladesh</p>
              </div>
            </div>

            <div className="contact-info-card">
              <div className="contact-icon-wrap">
                <Clock size={20} />
              </div>
              <div>
                <h4>Support Hours</h4>
                <p>24/7 Customer Support</p>
              </div>
            </div>
          </div>

          <div className="contact-form-card">
            {submitted ? (
              <div className="contact-success">
                <CheckCircle2 size={44} className="success-icon" />
                <h3>Message Sent!</h3>
                <p>Thank you for reaching out. Our team will get back to you within 24 hours.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setSubmitted(false)}
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="contact-form">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="contact-name">Full Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      name="name"
                      placeholder="John Doe"
                      value={formData.name}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="contact-email">Email Address</label>
                    <input
                      id="contact-email"
                      type="email"
                      name="email"
                      placeholder="john@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="contact-subject">Subject</label>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    placeholder="Booking inquiry or support"
                    value={formData.subject}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="contact-message">Message</label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows="4"
                    placeholder="Tell us how we can help..."
                    value={formData.message}
                    onChange={handleChange}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary contact-submit-btn">
                  <Send size={16} />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
