import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAdmin } from '../context/AdminContext';
import CustomDatePicker from './CustomDatePicker';
import { formatBDT } from '../utils/formatters';
import {
  X,
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  Users,
  CheckCircle2,
  MapPin,
  CreditCard,
  Smartphone,
  ArrowLeft,
  Lock,
} from 'lucide-react';
import './PublicBookingModal.css';

const formatCardNumber = (value) =>
  value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();

const formatExpiry = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
};

const detectCardBrand = (number) => {
  const digits = number.replace(/\s+/g, '');
  if (/^4/.test(digits)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MC';
  if (/^3[47]/.test(digits)) return 'AMEX';
  return 'CARD';
};

const PublicBookingModal = ({ service, isOpen, onClose }) => {
  const { addBooking, initiateOnlinePayment, confirmOnlinePayment, authToken, authUser } = useAdmin();

  const [step, setStep] = useState('details'); // 'details' | 'payment'
  const [customerName, setCustomerName] = useState(authUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState(authUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [bookingTime, setBookingTime] = useState('18:00');
  const [seats, setSeats] = useState(1);

  // Payment state
  const [paymentChannel, setPaymentChannel] = useState('Card'); // 'Card' | 'bKash' | 'Nagad'
  const [cardHolderName, setCardHolderName] = useState(authUser?.name || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // bKash / Nagad wallet state
  const [walletNumber, setWalletNumber] = useState('');
  const [walletIntent, setWalletIntent] = useState(null);
  const [walletOtp, setWalletOtp] = useState('');
  const [walletPin, setWalletPin] = useState('');

  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [blackoutDates, setBlackoutDates] = useState([]);

  useEffect(() => {
    const serviceId = service?._id || service?.id;
    if (!isOpen || !serviceId) return;
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    fetch(`${apiUrl}/api/services/${serviceId}/availability`)
      .then((res) => (res.ok ? res.json() : { blackoutDates: [] }))
      .then((data) => setBlackoutDates(data.blackoutDates || []))
      .catch(() => setBlackoutDates([]));
  }, [isOpen, service]);

  if (!isOpen || !service) return null;

  const totalPrice = Number(service.price || 0) * Number(seats || 1);

  const handleContinueToPayment = (e) => {
    e.preventDefault();
    if (!authToken) {
      setErrors({ global: 'Please sign in first (top right "Sign In" button) to create a booking.' });
      return;
    }

    const newErrors = {};
    if (!customerName.trim()) newErrors.customerName = 'Name is required';
    if (!customerEmail.trim()) newErrors.customerEmail = 'Email is required';
    if (!bookingDate) {
      newErrors.bookingDate = 'Date is required';
    } else if (blackoutDates.length > 0) {
      const target = new Date(bookingDate);
      const blocked = blackoutDates.find((b) => {
        const start = new Date(b.startDate);
        const end = new Date(b.endDate);
        return target >= start && target <= end;
      });
      if (blocked) {
        const msg = `This date is unavailable (${blocked.reason || 'Blocked by Admin'}).`;
        newErrors.bookingDate = msg;
        newErrors.global = msg;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (!cardHolderName) setCardHolderName(customerName.trim());
    setErrors({});
    setStep('payment');
  };

  const switchPaymentChannel = (channel) => {
    setPaymentChannel(channel);
    setWalletIntent(null);
    setWalletOtp('');
    setWalletPin('');
    setErrors({});
  };

  const handleSendWalletOtp = async () => {
    setErrors({});
    setIsSubmitting(true);
    try {
      const intent = await initiateOnlinePayment({
        amount: totalPrice,
        gateway: 'SSLCommerz',
        channel: paymentChannel,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        serviceName: service.name || service.title,
        walletNumber,
      });
      setWalletIntent(intent);
    } catch (err) {
      setErrors({ global: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePayAndConfirm = async (e) => {
    e.preventDefault();
    setErrors({});
    setIsSubmitting(true);

    try {
      let confirmation;

      if (paymentChannel === 'Card') {
        const intent = await initiateOnlinePayment({
          amount: totalPrice,
          gateway: 'Stripe',
          channel: 'Card',
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          serviceName: service.name || service.title,
          cardDetails: {
            holderName: cardHolderName,
            number: cardNumber,
            expiry: cardExpiry,
            cvc: cardCvc,
          },
        });

        confirmation = await confirmOnlinePayment({
          transactionId: intent.transactionId,
          gateway: intent.gateway,
          channel: 'Card',
          maskedAccount: intent.maskedAccount,
        });
      } else {
        if (!walletIntent) {
          throw new Error(`Please enter your ${paymentChannel} number and click Send OTP first.`);
        }
        confirmation = await confirmOnlinePayment({
          transactionId: walletIntent.transactionId,
          gateway: 'SSLCommerz',
          channel: paymentChannel,
          otp: walletOtp,
          pin: walletPin,
          maskedAccount: walletIntent.maskedAccount,
        });
      }

      const bookingData = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim() || walletNumber || '+880 1700-000000',
        serviceId: String(service.id || service._id || service.name || 'service'),
        serviceName: service.name || service.title,
        bookingDate,
        bookingTime,
        seats: Number(seats),
        totalPrice,
        paymentMethod: confirmation.channel || paymentChannel,
        paymentAccountMasked: confirmation.maskedAccount,
        paymentStatus: confirmation.paymentStatus,
        transactionId: confirmation.transactionId,
        paidAt: confirmation.paidAt,
        bookingStatus: 'Pending',
      };

      const created = await addBooking(bookingData);
      setConfirmedBooking(created);
    } catch (err) {
      setErrors({ global: err.message || 'Payment failed. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setConfirmedBooking(null);
    setStep('details');
    setCustomerName(authUser?.name || '');
    setCustomerEmail(authUser?.email || '');
    setCustomerPhone('');
    setSeats(1);
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setWalletNumber('');
    setWalletIntent(null);
    setWalletOtp('');
    setWalletPin('');
    setErrors({});
    onClose();
  };

  return createPortal(
    <div className="public-modal-overlay" onClick={handleCloseModal}>
      <div className="public-modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="public-modal-close" onClick={handleCloseModal} aria-label="Close modal">
          <X size={20} />
        </button>

        {confirmedBooking ? (
          <div className="booking-success-view">
            <div className="success-icon-badge">
              <CheckCircle2 size={42} />
            </div>
            <h3>Reservation & Payment Confirmed!</h3>
            <p className="success-subtext">
              Thank you, <strong>{customerName}</strong>! Your booking for{' '}
              <strong>{service.name || service.title}</strong> is confirmed, and an email & SMS
              notification has been triggered.
            </p>

            <div className="summary-box">
              <div className="summary-row">
                <span>Service:</span>
                <strong>{service.name || service.title}</strong>
              </div>
              <div className="summary-row">
                <span>Date & Time:</span>
                <strong>
                  {bookingDate} at {bookingTime}
                </strong>
              </div>
              <div className="summary-row">
                <span>Paid Via ({confirmedBooking.paymentMethod || paymentChannel}):</span>
                <strong>{confirmedBooking.paymentAccountMasked || confirmedBooking.paymentStatus}</strong>
              </div>
              {confirmedBooking.transactionId && (
                <div className="summary-row">
                  <span>Transaction ID:</span>
                  <strong>{confirmedBooking.transactionId}</strong>
                </div>
              )}
              <div className="summary-row highlight">
                <span>Total Paid:</span>
                <strong>{formatBDT(totalPrice)}</strong>
              </div>
            </div>

            <button className="btn btn-primary btn-full" onClick={handleCloseModal}>
              Done & Return to Website
            </button>
          </div>
        ) : step === 'payment' ? (
          <div className="booking-form-view">
            <div className="checkout-stepper">
              <span className="step-chip done">
                <span className="step-num">✓</span> Details
              </span>
              <span className="step-divider" />
              <span className="step-chip active">
                <span className="step-num">2</span> Payment
              </span>
            </div>

            <div className="modal-service-header">
              <div className="service-badge-pill">Secure Checkout</div>
              <h2>Pay {formatBDT(totalPrice)}</h2>
              <p className="service-loc font-medium">
                {service.name || service.title} • {seats} Seat(s) • {bookingDate} ({bookingTime})
              </p>
            </div>

            <form onSubmit={handlePayAndConfirm} className="public-booking-form">
              {errors.global && <div className="error-msg global-error">{errors.global}</div>}

              <div className="payment-methods-tabs">
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'Card' ? 'active-card' : ''}`}
                  onClick={() => switchPaymentChannel('Card')}
                >
                  <CreditCard size={18} />
                  <span>Card (Stripe)</span>
                </button>
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'bKash' ? 'active-bkash' : ''}`}
                  onClick={() => switchPaymentChannel('bKash')}
                >
                  <Smartphone size={18} />
                  <span>bKash</span>
                </button>
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'Nagad' ? 'active-nagad' : ''}`}
                  onClick={() => switchPaymentChannel('Nagad')}
                >
                  <Smartphone size={18} />
                  <span>Nagad</span>
                </button>
              </div>

              {paymentChannel === 'Card' ? (
                <div className="payment-card-box">
                  <div className="virtual-card-preview">
                    <div className="vcard-top">
                      <span className="vcard-chip" />
                      <span className="vcard-brand">{detectCardBrand(cardNumber)}</span>
                    </div>
                    <div className="vcard-number">
                      {cardNumber || '•••• •••• •••• ••••'}
                    </div>
                    <div className="vcard-bottom">
                      <div>
                        <span className="vcard-lbl">Cardholder</span>
                        <span className="vcard-val">{cardHolderName || 'YOUR NAME'}</span>
                      </div>
                      <div>
                        <span className="vcard-lbl">Expires</span>
                        <span className="vcard-val">{cardExpiry || 'MM/YY'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Cardholder Name</label>
                    <input
                      type="text"
                      placeholder="Name on card"
                      value={cardHolderName}
                      onChange={(e) => setCardHolderName(e.target.value)}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label required">Card Number</label>
                    <div className="input-with-icon">
                      <CreditCard size={18} className="field-icon" />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="4242 4242 4242 4242"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        className="form-control"
                        style={{ paddingRight: '4.2rem' }}
                      />
                      <span className="card-brand-badge">{detectCardBrand(cardNumber)}</span>
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label required">Expiry (MM/YY)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="12/28"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                        className="form-control"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label required">CVC</label>
                      <div className="input-with-icon">
                        <Lock size={16} className="field-icon" />
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          placeholder="123"
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          className="form-control"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="payment-card-box">
                  <div className={`wallet-banner ${paymentChannel === 'bKash' ? 'bkash' : 'nagad'}`}>
                    <span>{paymentChannel} Merchant Checkout</span>
                    <strong>{formatBDT(totalPrice)}</strong>
                  </div>

                  <div className="form-group">
                    <label className="form-label required">{paymentChannel} Account Number</label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <div className="input-with-icon" style={{ flex: 1 }}>
                        <Smartphone size={18} className="field-icon" />
                        <input
                          type="tel"
                          placeholder="017XXXXXXXX"
                          value={walletNumber}
                          onChange={(e) =>
                            setWalletNumber(e.target.value.replace(/\D/g, '').slice(0, 11))
                          }
                          disabled={Boolean(walletIntent)}
                          className="form-control"
                        />
                      </div>
                      {!walletIntent && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={handleSendWalletOtp}
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? 'Sending...' : 'Send OTP'}
                        </button>
                      )}
                    </div>
                  </div>

                  {walletIntent && (
                    <>
                      {walletIntent.demoOtp && (
                        <div className="otp-hint-box">
                          Sandbox SMS OTP sent to <strong>{walletIntent.maskedAccount}</strong>:{' '}
                          <strong>{walletIntent.demoOtp}</strong>
                        </div>
                      )}

                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label required">6-Digit OTP</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Enter OTP"
                            value={walletOtp}
                            onChange={(e) =>
                              setWalletOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label required">{paymentChannel} PIN</label>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={5}
                            placeholder="4–5 digit PIN"
                            value={walletPin}
                            onChange={(e) =>
                              setWalletPin(e.target.value.replace(/\D/g, '').slice(0, 5))
                            }
                            className="form-control"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="modal-price-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStep('details')}
                  disabled={isSubmitting}
                >
                  <ArrowLeft size={16} style={{ marginRight: 6 }} /> Back
                </button>
                <button
                  type="submit"
                  className="btn btn-primary submit-booking-btn"
                  disabled={isSubmitting || (paymentChannel !== 'Card' && !walletIntent)}
                >
                  {isSubmitting
                    ? 'Processing...'
                    : paymentChannel === 'Card'
                      ? `Pay ${formatBDT(totalPrice)}`
                      : `Verify & Pay ${formatBDT(totalPrice)}`}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="booking-form-view">
            <div className="checkout-stepper">
              <span className="step-chip active">
                <span className="step-num">1</span> Details
              </span>
              <span className="step-divider" />
              <span className="step-chip">
                <span className="step-num">2</span> Payment
              </span>
            </div>

            <div className="modal-service-header">
              <div className="service-badge-pill">{service.category}</div>
              <h2>Reserve {service.name || service.title}</h2>
              <p className="service-loc font-medium">
                <MapPin size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                {service.location} • {formatBDT(service.price)} {service.unit || ''}
              </p>
            </div>

            <form onSubmit={handleContinueToPayment} className="public-booking-form">
              {errors.global && <div className="error-msg global-error">{errors.global}</div>}
              <div className="form-group">
                <label className="form-label required">Full Name</label>
                <div className="input-with-icon">
                  <User size={18} className="field-icon" />
                  <input
                    type="text"
                    placeholder="Enter your full name..."
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.customerName) setErrors((prev) => ({ ...prev, customerName: '' }));
                    }}
                    className={`form-control ${errors.customerName ? 'is-invalid' : ''}`}
                  />
                </div>
                {errors.customerName && <span className="error-msg">{errors.customerName}</span>}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label required">Email Address</label>
                  <div className="input-with-icon">
                    <Mail size={18} className="field-icon" />
                    <input
                      type="email"
                      placeholder="your.email@example.com"
                      value={customerEmail}
                      onChange={(e) => {
                        setCustomerEmail(e.target.value);
                        if (errors.customerEmail) setErrors((prev) => ({ ...prev, customerEmail: '' }));
                      }}
                      className={`form-control ${errors.customerEmail ? 'is-invalid' : ''}`}
                    />
                  </div>
                  {errors.customerEmail && <span className="error-msg">{errors.customerEmail}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <div className="input-with-icon">
                    <Phone size={18} className="field-icon" />
                    <input
                      type="text"
                      placeholder="+880 1700-000000"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="form-control"
                    />
                  </div>
                </div>
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label required">Reservation Date</label>
                  <CustomDatePicker
                    value={bookingDate}
                    onChange={(val) => {
                      setBookingDate(val);
                      if (errors.bookingDate || errors.global) {
                        setErrors((prev) => ({ ...prev, bookingDate: '', global: '' }));
                      }
                    }}
                    blackoutDates={blackoutDates}
                    hasError={!!errors.bookingDate}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Preferred Time</label>
                  <div className="input-with-icon">
                    <Clock size={18} className="field-icon" />
                    <select
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      className="form-control"
                    >
                      <option value="10:00">10:00 AM</option>
                      <option value="12:00">12:00 PM</option>
                      <option value="14:00">02:00 PM</option>
                      <option value="16:00">04:00 PM</option>
                      <option value="18:00">06:00 PM</option>
                      <option value="20:00">08:00 PM</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Guests / Seats</label>
                  <div className="input-with-icon">
                    <Users size={18} className="field-icon" />
                    <input
                      type="number"
                      min="1"
                      max={service.availableSeats || 20}
                      value={seats}
                      onChange={(e) => setSeats(Math.max(1, parseInt(e.target.value) || 1))}
                      className="form-control"
                    />
                  </div>
                </div>
              </div>

              <div className="modal-price-footer">
                <div className="calculated-price">
                  <span className="price-label">Total Payment</span>
                  <span className="price-val font-extrabold">{formatBDT(totalPrice)}</span>
                </div>
                <button type="submit" className="btn btn-primary submit-booking-btn">
                  Continue to Payment
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default PublicBookingModal;
