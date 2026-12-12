import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getApiErrorMessage, registerUser } from '../api/axios';

function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    password: '',
    confirm_password: '',
    account_type: 'student',
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }

    if (/^\d+$/.test(formData.password)) {
      setError('Your password cannot contain only numbers.');
      return;
    }

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      await registerUser({
        ...formData,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        username: formData.username.trim(),
        email: formData.email.trim(),
      });

      navigate('/login', {
        replace: true,
        state: {
          registrationSuccess:
            'Your account has been created. You can now sign in.',
        },
      });
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Registration failed. Please review your details and try again.',
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page" id="main-content">
      <section className="login-card register-card" aria-labelledby="register-title">
        <div className="login-heading">
          <h1>MechSpace</h1>
          <p>Your Engineering Workspace</p>
        </div>

        <h2 id="register-title">Create your account</h2>
        <p className="login-description">
          Join MechSpace to manage your engineering projects and designs.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="register-field-row">
            <div className="login-field">
              <label htmlFor="first_name">First name</label>
              <input
                autoComplete="given-name"
                id="first_name"
                name="first_name"
                onChange={handleChange}
                required
                value={formData.first_name}
              />
            </div>

            <div className="login-field">
              <label htmlFor="last_name">Last name</label>
              <input
                autoComplete="family-name"
                id="last_name"
                name="last_name"
                onChange={handleChange}
                required
                value={formData.last_name}
              />
            </div>
          </div>

          <div className="login-field">
            <label htmlFor="username">Username</label>
            <input
              autoComplete="username"
              id="username"
              name="username"
              onChange={handleChange}
              required
              value={formData.username}
            />
          </div>

          <div className="login-field">
            <label htmlFor="email">Email address</label>
            <input
              autoComplete="email"
              id="email"
              name="email"
              onChange={handleChange}
              required
              type="email"
              value={formData.email}
            />
          </div>

          <div className="register-password-heading">
            <span className="login-field-label">Password</span>
            <button
              aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
              className="password-visibility"
              onClick={() => setShowPasswords((visible) => !visible)}
              type="button"
            >
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>

          <div className="login-field">
            <label className="visually-hidden" htmlFor="register-password">
              Password
            </label>
            <input
              autoComplete="new-password"
              id="register-password"
              minLength={8}
              name="password"
              onChange={handleChange}
              required
              type={showPasswords ? 'text' : 'password'}
              value={formData.password}
            />
            <small className="register-help">
              At least 8 characters; avoid common or all-numeric passwords.
            </small>
          </div>

          <div className="login-field">
            <label htmlFor="confirm_password">Confirm password</label>
            <input
              autoComplete="new-password"
              id="confirm_password"
              name="confirm_password"
              onChange={handleChange}
              required
              type={showPasswords ? 'text' : 'password'}
              value={formData.confirm_password}
            />
          </div>

          <div className="login-field">
            <label htmlFor="account_type">Account type</label>
            <select
              id="account_type"
              name="account_type"
              onChange={handleChange}
              value={formData.account_type}
            >
              <option value="student">Student</option>
              <option value="engineer">Engineer</option>
            </select>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="login-button"
            disabled={loading}
            type="submit"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="login-register-link">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}

export default Register;
