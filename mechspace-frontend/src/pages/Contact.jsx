import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHero, SectionHeading } from '../components/public/PublicPrimitives';

const initialForm = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

function validateForm(formData) {
  const errors = {};

  if (!formData.name.trim()) {
    errors.name = 'Enter your name.';
  }

  if (!formData.email.trim()) {
    errors.email = 'Enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (!formData.subject.trim()) {
    errors.subject = 'Enter a subject.';
  }

  if (!formData.message.trim()) {
    errors.message = 'Enter a message.';
  } else if (formData.message.trim().length < 10) {
    errors.message = 'Message must contain at least 10 characters.';
  }

  return errors;
}

function Contact() {
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);

  const updateField = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateForm(formData);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setStatus({
        type: 'error',
        message: 'Please correct the highlighted fields before continuing.',
      });
      return;
    }

    setStatus({
      type: 'info',
      message:
        'Your message is complete, but this form is not connected to a contact service. Nothing has been sent.',
    });
  };

  return (
    <main className="public-interior-page" id="main-content">
      <PageHero
        aside={(
          <div className="public-contact-hero-card">
            <span className="public-contact-hero-icon" aria-hidden="true">M.</span>
            <strong>We welcome your questions and feedback.</strong>
            <p>
              This contact form is currently a non-transmitting preview.
            </p>
          </div>
        )}
        description="Have a question about MechSpace or want to share feedback? Use the form preview below. We will be clear about what happens to your message."
        eyebrow="Contact MechSpace"
        title={<>Let’s start a conversation.</>}
        variant="contact"
      />

      <section className="public-content-section public-contact-section">
        <div className="public-container public-contact-grid">
          <div className="public-contact-copy">
            <SectionHeading
              description="Complete the form to check your message. It is not sent or stored because no contact API or delivery service is configured."
              eyebrow="Send us a message"
              title="Tell us what you have in mind."
            />

            <div className="public-contact-system-note" role="note">
              <span aria-hidden="true">i</span>
              <p>
                <strong>No contact backend is connected.</strong> Submitting
                this form only validates the fields in your browser. Your
                message is not delivered to MechSpace.
              </p>
            </div>

            <form className="public-contact-form" noValidate onSubmit={handleSubmit}>
              <div className="public-contact-form-row">
                <div className="public-form-field">
                  <label htmlFor="contact-name">Name</label>
                  <input
                    autoComplete="name"
                    aria-describedby={errors.name ? 'contact-name-error' : undefined}
                    aria-invalid={Boolean(errors.name)}
                    id="contact-name"
                    maxLength={100}
                    name="name"
                    onChange={updateField}
                    required
                    value={formData.name}
                  />
                  {errors.name && <span className="public-field-error" id="contact-name-error">{errors.name}</span>}
                </div>
                <div className="public-form-field">
                  <label htmlFor="contact-email">Email</label>
                  <input
                    autoComplete="email"
                    aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    aria-invalid={Boolean(errors.email)}
                    id="contact-email"
                    maxLength={254}
                    name="email"
                    onChange={updateField}
                    required
                    type="email"
                    value={formData.email}
                  />
                  {errors.email && <span className="public-field-error" id="contact-email-error">{errors.email}</span>}
                </div>
              </div>

              <div className="public-form-field">
                <label htmlFor="contact-subject">Subject</label>
                <input
                  aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                  aria-invalid={Boolean(errors.subject)}
                  id="contact-subject"
                  maxLength={160}
                  name="subject"
                  onChange={updateField}
                  required
                  value={formData.subject}
                />
                {errors.subject && <span className="public-field-error" id="contact-subject-error">{errors.subject}</span>}
              </div>

              <div className="public-form-field">
                <label htmlFor="contact-message">Message</label>
                <textarea
                  aria-describedby={errors.message ? 'contact-message-error' : 'contact-message-hint'}
                  aria-invalid={Boolean(errors.message)}
                  id="contact-message"
                  maxLength={3000}
                  name="message"
                  onChange={updateField}
                  required
                  rows="6"
                  value={formData.message}
                />
                {errors.message ? (
                  <span className="public-field-error" id="contact-message-error">{errors.message}</span>
                ) : (
                  <span className="public-form-hint" id="contact-message-hint">
                    At least 10 characters. Your message stays in this page and is not transmitted.
                  </span>
                )}
              </div>

              {status && (
                <p
                  className={`public-form-status public-form-status-${status.type}`}
                  role={status.type === 'error' ? 'alert' : 'status'}
                >
                  {status.message}
                </p>
              )}

              <button className="public-button public-button-primary" type="submit">
                Check message
                <span aria-hidden="true">→</span>
              </button>
            </form>
          </div>

          <aside className="public-contact-information">
            <p className="public-eyebrow">Contact information</p>
            <h2>Clear routes to the right place.</h2>
            <p>
              No public email address, phone number or office address is
              currently configured for MechSpace. We have not added sample
              contact details.
            </p>
            <div className="public-contact-info-rule" />
            <h3>Helpful links</h3>
            <Link to="/about">
              <span>About MechSpace</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/services">
              <span>Explore services</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/register">
              <span>Create an account</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <Link to="/login">
              <span>Sign in to your workspace</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </aside>
        </div>
      </section>
    </main>
  );
}

export default Contact;
