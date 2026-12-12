import { useEffect, useState } from 'react';

import {
  getApiErrorMessage,
  getPayment,
  getPayments,
  getPaymentServices,
  initiatePayment,
} from '../api/axios';
import './Payments.css';

function isValidKenyanPhone(value) {
  if (!/^[+0-9()\s-]+$/.test(value)) {
    return false;
  }

  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `254${digits.slice(1)}`;
  } else if (/^[17]\d{8}$/.test(digits)) {
    digits = `254${digits}`;
  }

  return /^254[17]\d{8}$/.test(digits);
}

function formatAmount(amount) {
  return new Intl.NumberFormat('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatDate(value) {
  if (!value) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function statusLabel(status) {
  return {
    pending: 'Awaiting confirmation',
    successful: 'Successful',
    failed: 'Failed',
    cancelled: 'Cancelled',
  }[status] || status;
}

function Payments() {
  const [services, setServices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [serviceKey, setServiceKey] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [activePayment, setActivePayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const activePaymentId = activePayment?.id;
  const activePaymentStatus = activePayment?.status;

  useEffect(() => {
    let active = true;

    async function loadPaymentsPage() {
      try {
        const [serviceData, paymentData] = await Promise.all([
          getPaymentServices(),
          getPayments(),
        ]);
        if (active) {
          setServices(serviceData);
          setPayments(paymentData);
          setServiceKey(serviceData[0]?.key || '');
          setActivePayment(
            paymentData.find((payment) => payment.status === 'pending') || null,
          );
        }
      } catch (requestError) {
        if (active) {
          setError(getApiErrorMessage(
            requestError,
            'Could not load payment services and history.',
          ));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPaymentsPage();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activePaymentId || activePaymentStatus !== 'pending') {
      return undefined;
    }

    let active = true;
    const pollPayment = async () => {
      try {
        const updatedPayment = await getPayment(activePaymentId);
        if (active) {
          setActivePayment(updatedPayment);
          setPayments((currentPayments) => currentPayments.map((payment) => (
            payment.id === updatedPayment.id ? updatedPayment : payment
          )));
          setError('');
        }
      } catch (requestError) {
        if (active) {
          setError(getApiErrorMessage(
            requestError,
            'Could not refresh the payment status.',
          ));
        }
      }
    };

    const timer = window.setInterval(pollPayment, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activePaymentId, activePaymentStatus]);

  const selectedService = services.find((service) => service.key === serviceKey);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!selectedService || !isValidKenyanPhone(phoneNumber)) {
      setError('Choose a service and enter a valid Kenyan mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const payment = await initiatePayment({
        service_key: selectedService.key,
        phone_number: phoneNumber,
      });
      setActivePayment(payment);
      setPayments((currentPayments) => [
        payment,
        ...currentPayments.filter((item) => item.id !== payment.id),
      ]);
    } catch (requestError) {
      const failedPayment = requestError.response?.data?.payment;
      if (failedPayment) {
        setActivePayment(failedPayment);
        setPayments((currentPayments) => [
          failedPayment,
          ...currentPayments.filter((item) => item.id !== failedPayment.id),
        ]);
      }
      setError(getApiErrorMessage(
        requestError,
        'Could not start the sandbox payment.',
      ));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="payments-page">
      <header className="payments-header">
        <div>
          <p className="payments-eyebrow">MechSpace sandbox</p>
          <h1>Engineering service payments</h1>
          <p>
            Try a simulated M-Pesa checkout for a demonstration engineering
            service. No live payments are processed.
          </p>
        </div>
        <span className="payments-sandbox-badge">Sandbox only</span>
      </header>

      {error && <p className="payments-error" role="alert">{error}</p>}

      <div className="payments-layout">
        <section className="payments-panel" aria-labelledby="services-title">
          <div className="payments-section-heading">
            <div>
              <p className="payments-eyebrow">Select a service</p>
              <h2 id="services-title">Demonstration services</h2>
            </div>
            <span className="payments-currency">Prices in KES</span>
          </div>

          {loading ? (
            <p className="payments-state" role="status">Loading services…</p>
          ) : services.length === 0 ? (
            <p className="payments-state">No payment services are available.</p>
          ) : (
            <div className="payments-service-list">
              {services.map((service) => (
                <label
                  className={`payments-service-card${service.key === serviceKey ? ' is-selected' : ''}`}
                  key={service.key}
                >
                  <input
                    checked={service.key === serviceKey}
                    name="payment-service"
                    onChange={() => setServiceKey(service.key)}
                    type="radio"
                    value={service.key}
                  />
                  <span className="payments-service-copy">
                    <strong>{service.name}</strong>
                    <span>{service.description}</span>
                  </span>
                  <span className="payments-service-price">
                    KES {formatAmount(service.amount)}
                  </span>
                </label>
              ))}
            </div>
          )}

          <form className="payments-form" onSubmit={handleSubmit}>
            <label htmlFor="payment-phone">M-Pesa phone number</label>
            <div className="payments-phone-field">
              <span aria-hidden="true">+254</span>
              <input
                autoComplete="tel"
                id="payment-phone"
                inputMode="tel"
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="0712 345 678"
                type="tel"
                value={phoneNumber}
              />
            </div>
            <p className="payments-hint">
              Use a Kenyan number registered for M-Pesa. Formats such as
              0712345678 or +254712345678 are accepted.
            </p>
            <button
              className="payments-submit"
              disabled={
                loading
                || submitting
                || !selectedService
                || !isValidKenyanPhone(phoneNumber)
              }
              type="submit"
            >
              {submitting ? 'Starting secure checkout…' : 'Initiate sandbox payment'}
            </button>
            <p className="payments-disclaimer">
              Selecting a service starts an STK Push on the sandbox only.
              Approval happens in the M-Pesa prompt; MechSpace cannot mark a
              payment successful.
            </p>
          </form>
        </section>

        <aside className="payments-aside">
          {activePayment && (
            <section
              className={`payments-result payments-result-${activePayment.status}`}
              aria-live="polite"
              aria-labelledby="payment-status-title"
            >
              <p className="payments-eyebrow">Latest checkout</p>
              <h2 id="payment-status-title">{statusLabel(activePayment.status)}</h2>
              <p>{activePayment.service_name} · KES {formatAmount(activePayment.amount)}</p>
              {activePayment.status === 'pending' && (
                <p className="payments-pending-note">
                  Approve or cancel the request on your phone. This status
                  refreshes automatically.
                </p>
              )}
              {activePayment.receipt_number && (
                <p>Receipt: <strong>{activePayment.receipt_number}</strong></p>
              )}
            </section>
          )}

          <section className="payments-history" aria-labelledby="payment-history-title">
            <div className="payments-section-heading">
              <div>
                <p className="payments-eyebrow">Your account</p>
                <h2 id="payment-history-title">Payment history</h2>
              </div>
            </div>
            {loading ? (
              <p className="payments-state" role="status">Loading history…</p>
            ) : payments.length === 0 ? (
              <p className="payments-state">
                Your sandbox payment history will appear here.
              </p>
            ) : (
              <ul className="payments-history-list">
                {payments.map((payment) => (
                  <li className="payments-history-item" key={payment.id}>
                    <div className="payments-history-main">
                      <strong>{payment.service_name}</strong>
                      <span>
                        KES {formatAmount(payment.amount)} · •••• {payment.phone_number.slice(-4)}
                      </span>
                    </div>
                    <div className="payments-history-meta">
                      <span className={`payments-status payments-status-${payment.status}`}>
                        {statusLabel(payment.status)}
                      </span>
                      <time dateTime={payment.created_at}>
                        {formatDate(payment.created_at)}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

export default Payments;
