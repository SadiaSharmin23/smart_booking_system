import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAdmin } from '../context/AdminContext';
import CustomDatePicker from './CustomDatePicker';
import { formatBDT } from '../utils/formatters';
import {
  X,
  Clock,
  User,
  Mail,
  Phone,
  Users,
  CheckCircle2,
  MapPin,
  CreditCard,
  ArrowLeft,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import './PublicBookingModal.css';

const formatCardNumber = (value) => value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const formatCardExpiry = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};
const isFutureExpiry = (value) => {
  if (!/^\d{2}\/\d{2}$/.test(value)) return false;
  const [month, year] = value.split('/').map(Number);
  if (month < 1 || month > 12) return false;
  const expiry = new Date(2000 + year, month, 1);
  const now = new Date();
  return expiry > new Date(now.getFullYear(), now.getMonth(), 1);
};

const PublicBookingModal = ({ service, isOpen, onClose }) => {
  const { addBooking, initiateOnlinePayment, confirmDemoPayment, deleteBooking, authToken, authUser } = useAdmin();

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
  const [paymentMode, setPaymentMode] = useState('demo');
  const [paymentResult, setPaymentResult] = useState(null);
  const [hostedCheckout, setHostedCheckout] = useState(null);
  const [walletAccountNumber, setWalletAccountNumber] = useState('');
  const [walletPhoneMasked, setWalletPhoneMasked] = useState('');
  const [walletStep, setWalletStep] = useState('mobile');
  const [mockOtp, setMockOtp] = useState('');
  const [mockWalletPin, setMockWalletPin] = useState('');
  const [cardholderName, setCardholderName] = useState(authUser?.name || '');
  const [demoCardNumber, setDemoCardNumber] = useState('');
  const [demoCardExpiry, setDemoCardExpiry] = useState('');
  const [demoCardCvc, setDemoCardCvc] = useState('');
  const [cardChallenge, setCardChallenge] = useState(false);
  const [cardChallengeCode, setCardChallengeCode] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [blackoutDates, setBlackoutDates] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    fetch(`${apiUrl}/api/payments/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data?.mode) setPaymentMode(data.mode); })
      .catch(() => setPaymentMode('demo'));
  }, [isOpen]);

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
  const bookingIdValue = paymentResult?._id || paymentResult?.id || '';
  const bookingReference = bookingIdValue ? `SB-${String(bookingIdValue).slice(-8).toUpperCase()}` : '—';

  const handleContinueToPayment = (e) => {
    e.preventDefault();
    if (!authToken) {
      setErrors({ global: 'Please sign in first (top right "Sign In" button) to create a booking.' });
      return;
    }

    const newErrors = {};
    if (!customerName.trim()) newErrors.customerName = 'Name is required';
    if (!customerEmail.trim()) newErrors.customerEmail = 'Email is required';
    const phoneDigits = customerPhone.replace(/\D/g, '');
    const localPhone = phoneDigits.startsWith('880') ? `0${phoneDigits.slice(3)}` : phoneDigits;
    if (!/^01[3-9]\d{8}$/.test(localPhone)) newErrors.customerPhone = 'Enter a valid Bangladesh mobile number for booking updates.';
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

    setErrors({});
    setStep('payment');
  };

  const switchPaymentChannel = (channel) => {
    if (hostedCheckout) return;
    setPaymentChannel(channel);
    setErrors({});
  };

  const handlePayAndConfirm = async (e) => {
    e.preventDefault();
    setErrors({});
    setIsSubmitting(true);

    let bookingId;
    let checkoutSessionId;
    try {
      const created = await addBooking({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        serviceId: String(service.id || service._id || service.name || 'service'),
        serviceName: service.name || service.title,
        bookingDate,
        bookingTime,
        seats: Number(seats),
        totalPrice,
        paymentMethod: paymentChannel === 'Card' ? 'Stripe' : 'SSLCommerz',
        paymentStatus: 'Pending',
        bookingStatus: 'Pending',
      });
      if (!created) throw new Error('The booking could not be created. Please try again.');
      bookingId = created._id || created.id;

      const checkout = await initiateOnlinePayment({
        bookingId,
        gateway: paymentChannel === 'Card' ? 'Stripe' : 'SSLCommerz',
        channel: paymentChannel,
      });
      checkoutSessionId = checkout.transactionId;
      if (checkout.mode === 'demo') {
        setWalletAccountNumber(customerPhone);
        setWalletPhoneMasked('');
        setWalletStep('mobile');
        setMockOtp('');
        setMockWalletPin('');
        setCardholderName(customerName);
        setDemoCardNumber('');
        setDemoCardExpiry('');
        setDemoCardCvc('');
        setCardChallenge(false);
        setCardChallengeCode('');
        setHostedCheckout({ sessionId: checkout.transactionId, bookingId });
      } else {
        if (!checkout.redirectUrl) throw new Error('Payment provider did not return a checkout URL.');
        window.location.assign(checkout.redirectUrl);
      }
    } catch (err) {
      if (checkoutSessionId) {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        await fetch(`${apiUrl}/api/payments/cancel-demo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ sessionId: checkoutSessionId }),
        }).catch(() => {});
      }
      if (bookingId) await deleteBooking(bookingId);
      setErrors({ global: err.message || 'Payment failed. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const completeHostedDemoPayment = async () => {
    if (!hostedCheckout) return;
    if (paymentChannel === 'Card') {
      const cardDigits = demoCardNumber.replace(/\D/g, '');
      if (!cardholderName.trim() || !['4242424242424242', '4000000000003220'].includes(cardDigits) || !isFutureExpiry(demoCardExpiry) || !/^\d{3}$/.test(demoCardCvc)) {
        setErrors({ global: 'Use a valid test card number, future expiry date, and 3-digit test CVC.' });
        return;
      }
      if (cardDigits === '4000000000003220' && !cardChallenge) {
        setCardChallenge(true);
        setErrors({});
        return;
      }
      if (cardChallenge && cardChallengeCode !== '123456') {
        setErrors({ global: 'For this 3-D Secure test card, enter the test verification code 123456.' });
        return;
      }
    }
    if (paymentChannel !== 'Card') {
      const digits = walletAccountNumber.replace(/\D/g, '');
      const localNumber = digits.startsWith('880') ? `0${digits.slice(3)}` : digits;
      if (!/^01[3-9]\d{8}$/.test(localNumber)) {
        setErrors({ global: `Enter a valid Bangladesh ${paymentChannel} account number.` });
        return;
      }
      if (walletStep !== 'pin') {
        setErrors({ global: 'Complete the mobile verification steps first.' });
        return;
      }
      const pinLength = paymentChannel === 'bKash' ? 5 : 4;
      if (!new RegExp(`^\\d{${pinLength}}$`).test(mockWalletPin)) {
        setErrors({ global: `Enter the ${pinLength}-digit ${paymentChannel} sandbox PIN.` });
        return;
      }
    }
    setIsSubmitting(true);
    setErrors({});
    try {
      const paidBooking = await confirmDemoPayment(hostedCheckout.sessionId);
      setDemoCardNumber('');
      setDemoCardExpiry('');
      setDemoCardCvc('');
      setMockOtp('');
      setMockWalletPin('');
      setCardChallengeCode('');
      setPaymentResult(paidBooking);
      setHostedCheckout(null);
    } catch (err) {
      setErrors({ global: err.message || 'Payment could not be completed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestMockOtp = async () => {
    const digits = walletAccountNumber.replace(/\D/g, '');
    const localNumber = digits.startsWith('880') ? `0${digits.slice(3)}` : digits;
    if (!/^01[3-9]\d{8}$/.test(localNumber)) {
      setErrors({ global: `Enter a valid Bangladesh ${paymentChannel} account number first.` });
      return;
    }
    setErrors({});
    setMockOtp('');
    setMockWalletPin('');
    setIsSubmitting(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const response = await fetch(`${apiUrl}/api/payments/wallet/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ sessionId: hostedCheckout.sessionId, phone: localNumber }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not send verification code.');
      setWalletPhoneMasked(data.phone || localNumber);
      setWalletStep('otp');
    } catch (error) {
      setErrors({ global: error.message || 'Could not send verification code.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyMockOtp = async () => {
    if (!/^\d{6}$/.test(mockOtp)) {
      setErrors({ global: 'Enter the 6-digit code from the payment server terminal.' });
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const response = await fetch(`${apiUrl}/api/payments/wallet/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ sessionId: hostedCheckout.sessionId, code: mockOtp }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Verification code could not be confirmed.');
      setWalletStep('pin');
    } catch (error) {
      setErrors({ global: error.message || 'Verification code could not be confirmed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const cancelHostedDemoPayment = async () => {
    if (!hostedCheckout) return;
    setIsSubmitting(true);
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    await fetch(`${apiUrl}/api/payments/cancel-demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ sessionId: hostedCheckout.sessionId }),
    }).catch(() => {});
    await deleteBooking(hostedCheckout.bookingId);
    setHostedCheckout(null);
    setDemoCardNumber('');
    setDemoCardExpiry('');
    setDemoCardCvc('');
    setMockOtp('');
    setMockWalletPin('');
    setCardChallengeCode('');
    setCardChallenge(false);
    setWalletStep('mobile');
    setIsSubmitting(false);
  };

  const handleCloseModal = () => {
    if (hostedCheckout) {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      fetch(`${apiUrl}/api/payments/cancel-demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ sessionId: hostedCheckout.sessionId }),
      }).catch(() => {});
      deleteBooking(hostedCheckout.bookingId);
    }
    setStep('details');
    setPaymentResult(null);
    setCustomerName(authUser?.name || '');
    setCustomerEmail(authUser?.email || '');
    setCustomerPhone('');
    setSeats(1);
    setHostedCheckout(null);
    setWalletAccountNumber('');
    setWalletPhoneMasked('');
    setWalletStep('mobile');
    setMockOtp('');
    setMockWalletPin('');
    setCardholderName(authUser?.name || '');
    setDemoCardNumber('');
    setDemoCardExpiry('');
    setDemoCardCvc('');
    setCardChallenge(false);
    setCardChallengeCode('');
    setErrors({});
    onClose();
  };

  return createPortal(
    <div className={`public-modal-overlay ${hostedCheckout ? 'mock-gateway-overlay' : ''}`} onClick={handleCloseModal}>
      <div className="public-modal-content" onClick={(e) => e.stopPropagation()}>
        {!hostedCheckout && <button className="public-modal-close" onClick={handleCloseModal} aria-label="Close modal"><X size={20} /></button>}

        {hostedCheckout ? (
          <div className="mock-gateway-checkout">
            <div className="mock-gateway-topbar">
              <div className="mock-gateway-brand"><span><ShieldCheck size={21} /></span><div><strong>SSLCOMMERZ</strong><small>Secure payment gateway</small></div></div>
              <span className="mock-gateway-status"><Lock size={12} /> Sandbox</span>
            </div>
            <div className="mock-gateway-banner">
              <span>ORDER PAYMENT</span>
              <h2>{formatBDT(totalPrice)}</h2>
              <p>{service.name || service.title} <i /> {bookingDate} · {bookingTime}</p>
            </div>
            <div className="mock-gateway-content">
              <div className="mock-gateway-section-title"><div><strong>{paymentChannel === 'Card' ? cardChallenge ? 'Bank verification' : 'Card details' : walletStep === 'mobile' ? 'Enter wallet number' : walletStep === 'otp' ? 'Verify your number' : 'Authorize payment'}</strong><span>{paymentChannel === 'Card' ? cardChallenge ? '3-D Secure authentication' : 'Enter test card details to continue' : `Step ${walletStep === 'mobile' ? 1 : walletStep === 'otp' ? 2 : 3} of 3`}</span></div><span className="mock-gateway-step">{paymentChannel === 'Card' ? cardChallenge ? '2 / 2' : '1 / 2' : `${walletStep === 'mobile' ? 1 : walletStep === 'otp' ? 2 : 3} / 3`}</span></div>
              <div className="mock-gateway-selected-method">
                {paymentChannel === 'Card' ? <CreditCard size={20} /> : <img src={`/payment-brands/${paymentChannel === 'bKash' ? 'bkash' : 'nagad'}.svg`} alt="" />}
                <div><strong>{paymentChannel === 'Card' ? 'Card payment' : `${paymentChannel} mobile banking`}</strong><span>{paymentChannel === 'Card' ? 'Credit or debit card' : 'Pay from your mobile wallet'}</span></div>
                <CheckCircle2 size={18} className="mock-gateway-check" />
              </div>
              {paymentChannel === 'Card' ? (
                <div className="mock-gateway-input-area">
                  {cardChallenge ? (
                    <div className="mock-card-challenge">
                      <span className="mock-card-challenge-icon"><ShieldCheck size={21} /></span>
                      <strong>Verify this payment with your bank</strong>
                      <p>A one-time test code is required for this 3-D Secure card.</p>
                      <label htmlFor="mock-card-challenge-code">Verification code</label>
                      <input id="mock-card-challenge-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={cardChallengeCode} onChange={(event) => setCardChallengeCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit test code" />
                      <small>Test code: 123456</small>
                      <button type="button" className="mock-wallet-send" onClick={() => { setCardChallenge(false); setCardChallengeCode(''); setErrors({}); }}>Back to card details</button>
                    </div>
                  ) : <>
                    <label htmlFor="gateway-cardholder">Name on card</label>
                    <input id="gateway-cardholder" autoComplete="off" value={cardholderName} onChange={(event) => setCardholderName(event.target.value)} placeholder="Cardholder name" />
                    <label htmlFor="gateway-card-number">Card number</label>
                    <div className="mock-gateway-phone-input"><CreditCard size={17} /><input id="gateway-card-number" inputMode="numeric" autoComplete="off" value={demoCardNumber} onChange={(event) => { setDemoCardNumber(formatCardNumber(event.target.value)); setCardChallenge(false); setCardChallengeCode(''); }} placeholder="1234  5678  9012  3456" /></div>
                    <div className="mock-card-expiry-cvc">
                      <div><label htmlFor="gateway-card-expiry">Expiry date</label><input id="gateway-card-expiry" inputMode="numeric" autoComplete="off" value={demoCardExpiry} onChange={(event) => setDemoCardExpiry(formatCardExpiry(event.target.value))} placeholder="MM/YY" /></div>
                      <div><label htmlFor="gateway-card-cvc">Security code</label><input id="gateway-card-cvc" type="password" inputMode="numeric" autoComplete="off" maxLength={3} value={demoCardCvc} onChange={(event) => setDemoCardCvc(event.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="CVC" /></div>
                    </div>
                    <small>Successful test card: 4242 4242 4242 4242 · 3-D Secure test: 4000 0000 0000 3220</small>
                  </>}
                </div>
              ) : (
                <div className="mock-gateway-input-area">
                  {walletStep === 'mobile' && <>
                    <label htmlFor="gateway-wallet-number">{paymentChannel} account mobile number</label>
                    <div className="mock-gateway-phone-input"><Phone size={17} /><input id="gateway-wallet-number" type="tel" inputMode="tel" autoComplete="tel" value={walletAccountNumber} onChange={(event) => { setWalletAccountNumber(event.target.value.replace(/[^\d+\s-]/g, '').slice(0, 18)); setWalletStep('mobile'); setMockOtp(''); setMockWalletPin(''); }} placeholder="01XXXXXXXXX" /></div>
                    <button type="button" className="mock-wallet-send" onClick={requestMockOtp} disabled={isSubmitting}>{isSubmitting ? 'Sending code…' : 'Send verification code'}</button>
                  </>}
                  {walletStep === 'otp' && <>
                    <div className="mock-wallet-code-hint"><CheckCircle2 size={15} /><span>Code sent to <strong>{walletPhoneMasked}</strong>. Check the payment server terminal.</span></div>
                    <label htmlFor="mock-wallet-otp">Verification code</label>
                    <input id="mock-wallet-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mockOtp} onChange={(event) => setMockOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit code" />
                    <div className="mock-wallet-inline-actions"><button type="button" className="mock-wallet-send" onClick={() => { setWalletStep('mobile'); setErrors({}); }}>Change number</button><button type="button" className="mock-wallet-send" onClick={requestMockOtp} disabled={isSubmitting}>Resend code</button><button type="button" className="mock-wallet-verify" onClick={verifyMockOtp} disabled={isSubmitting}>{isSubmitting ? 'Verifying…' : 'Verify code'}</button></div>
                  </>}
                  {walletStep === 'pin' && <>
                    <div className="mock-wallet-code-hint"><CheckCircle2 size={15} /><span>Mobile number verified · {walletPhoneMasked}</span></div>
                    <label htmlFor="mock-wallet-pin">{paymentChannel} wallet PIN</label>
                    <input id="mock-wallet-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={paymentChannel === 'bKash' ? 5 : 4} value={mockWalletPin} onChange={(event) => setMockWalletPin(event.target.value.replace(/\D/g, '').slice(0, paymentChannel === 'bKash' ? 5 : 4))} placeholder={`Enter ${paymentChannel === 'bKash' ? 5 : 4}-digit test PIN`} />
                    <small>Enter any {paymentChannel === 'bKash' ? '5' : '4'} digits for this local demo. This PIN is not sent to the server or saved.</small>
                  </>}
                </div>
              )}
              <div className="mock-gateway-safe-note"><Lock size={15} /><span>{paymentChannel === 'Card' ? 'Test card data and 3-D Secure code stay in this browser; only the mock payment session is sent to the demo API.' : 'Sandbox simulation. The verification code is checked by your local demo server; wallet PIN stays in this browser only.'}</span></div>
              {errors.global && <div className="error-msg global-error">{errors.global}</div>}
              <div className="mock-gateway-actions">
                <button type="button" className="mock-gateway-cancel" onClick={cancelHostedDemoPayment} disabled={isSubmitting}>Cancel</button>
                <button type="button" className="mock-gateway-pay" onClick={completeHostedDemoPayment} disabled={isSubmitting || (paymentChannel !== 'Card' && walletStep !== 'pin')}>{isSubmitting ? 'Processing payment…' : paymentChannel === 'Card' ? `${cardChallenge ? 'Verify & pay' : 'Pay'} ${formatBDT(totalPrice)}` : `Pay with ${paymentChannel} · ${formatBDT(totalPrice)}`}</button>
              </div>
              <div className="mock-gateway-disclosure">Sandbox checkout · no real charge</div>
            </div>
          </div>
        ) : paymentResult ? (
          <div className="payment-success-view">
            <span className="payment-success-icon"><CheckCircle2 size={34} /></span>
            <p className="payment-success-eyebrow">PAYMENT RECEIPT</p>
            <h2>Payment successful</h2>
            <p className="payment-success-copy">Your reservation request has been sent. We’ll update you when it is confirmed.</p>
            <div className="payment-success-summary">
              <div><span>Booking reference</span><strong>{bookingReference}</strong></div>
              <div className="payment-receipt-booking-id"><span>Booking ID</span><strong>{bookingIdValue || 'Not available'}</strong></div>
              <div><span>Service</span><strong>{paymentResult.serviceName}</strong></div>
              <div><span>Booked by</span><strong>{paymentResult.customerName || authUser?.name || customerName}</strong></div>
              <div><span>Email</span><strong>{paymentResult.customerEmail || authUser?.email || customerEmail}</strong></div>
              <div><span>Contact number</span><strong>{paymentResult.customerPhone || customerPhone || '—'}</strong></div>
              <div><span>Date &amp; time</span><strong>{paymentResult.bookingDate} · {paymentResult.bookingTime}</strong></div>
              <div><span>Guests / seats</span><strong>{paymentResult.seats || seats}</strong></div>
              <div><span>Payment method</span><strong>{paymentChannel}</strong></div>
              <div><span>Payment status</span><strong className="payment-success-paid">Paid</strong></div>
              <div className="payment-success-total"><span>Total paid</span><strong>{formatBDT(paymentResult.totalPrice ?? totalPrice)}</strong></div>
            </div>
            <button type="button" className="btn btn-primary btn-full" onClick={handleCloseModal}>Done</button>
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
              <div className="service-badge-pill">BOOKING SUMMARY</div>
              <div className="payment-review-heading">
                <div><h2>Choose how to pay</h2><p className="service-loc font-medium">{service.name || service.title} · {bookingDate} at {bookingTime}</p></div>
                <div className="payment-review-total"><span>Total due</span><strong>{formatBDT(totalPrice)}</strong></div>
              </div>
            </div>

            <form onSubmit={handlePayAndConfirm} className="public-booking-form">
              {errors.global && <div className="error-msg global-error">{errors.global}</div>}

              <div className="payment-methods-tabs">
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'Card' ? 'active-card' : ''}`}
                  onClick={() => switchPaymentChannel('Card')}
                  disabled={Boolean(hostedCheckout)}
                >
                  <CreditCard size={18} />
                  <span>Card (Stripe)</span>
                </button>
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'bKash' ? 'active-bkash' : ''}`}
                  onClick={() => switchPaymentChannel('bKash')}
                  disabled={Boolean(hostedCheckout) && paymentChannel !== 'bKash'}
                >
                  <img className="payment-brand-logo" src="/payment-brands/bkash.svg" alt="" />
                  <span>bKash</span>
                </button>
                <button
                  type="button"
                  className={`payment-tab-btn ${paymentChannel === 'Nagad' ? 'active-nagad' : ''}`}
                  onClick={() => switchPaymentChannel('Nagad')}
                  disabled={Boolean(hostedCheckout) && paymentChannel !== 'Nagad'}
                >
                  <img className="payment-brand-logo" src="/payment-brands/nagad.svg" alt="" />
                  <span>Nagad</span>
                </button>
              </div>

              <div className="payment-route-card">
                <div className="payment-route-heading">
                  <span className={`payment-route-icon route-${paymentChannel.toLowerCase()}`}>
                    {paymentChannel === 'Card' ? <CreditCard size={19} /> : <img src={`/payment-brands/${paymentChannel === 'bKash' ? 'bkash' : 'nagad'}.svg`} alt="" />}
                  </span>
                  <div><strong>{paymentChannel === 'Card' ? 'Card checkout' : `${paymentChannel} wallet checkout`}</strong><span>{paymentMode === 'demo' ? 'Secure checkout flow' : `Continue securely with ${paymentChannel === 'Card' ? 'Stripe' : 'SSLCommerz'}`}</span></div>
                  <Lock size={16} className="payment-route-lock" />
                </div>
                <div className="payment-route-steps">
                  {(paymentChannel === 'Card' ? ['Payment details', 'Secure authorization', 'Booking confirmation'] : ['Wallet number', 'Verification code', 'Wallet PIN']).map((label, index) => (
                    <div className="payment-route-step" key={label}><span>{index + 1}</span><small>{label}</small></div>
                  ))}
                </div>
              </div>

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
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? 'Processing...'
                    : paymentChannel === 'Card'
                      ? `Continue${paymentMode === 'live' ? ' to Stripe' : ''} · ${formatBDT(totalPrice)}`
                      : `Continue to ${paymentChannel} · ${formatBDT(totalPrice)}`}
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
                {service.location} · {formatBDT(service.price)} {service.unit || ''}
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
                  <label className="form-label required">Phone Number</label>
                  <div className="input-with-icon">
                    <Phone size={18} className="field-icon" />
                    <input
                      type="text"
                      placeholder="017XXXXXXXX"
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (errors.customerPhone) setErrors((prev) => ({ ...prev, customerPhone: '' }));
                      }}
                      className={`form-control ${errors.customerPhone ? 'is-invalid' : ''}`}
                    />
                  </div>
                  {errors.customerPhone && <span className="error-msg">{errors.customerPhone}</span>}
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
