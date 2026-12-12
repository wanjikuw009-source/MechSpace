import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginUser, getApiErrorMessage } from '../api/axios';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError('');

    try {
      const user = await loginUser(
        formData.username,
        formData.password
      );

      onLogin(user);
      navigate('/dashboard');
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Login failed. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page" id="main-content">
      <div className="login-card">

        <div className="login-heading">
          <h1>MechSpace</h1>
          <p>Your Engineering Workspace</p>
        </div>

        <h2>Welcome Back</h2>

        <p className="login-description">
          Sign in to access your engineering projects and workspace.
        </p>

        {location.state?.registrationSuccess && (
          <p className="registration-success" role="status">
            {location.state.registrationSuccess}
          </p>
        )}

        <form onSubmit={handleSubmit}>

          <div className="login-field">
            <label htmlFor="username">Username</label>

            <input
              id="username"
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="Enter your username"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="password">Password</label>

            <input
              id="password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

        </form>

        <p className="login-footer">
          MechSpace v1.0 · Engineering made organized.
        </p>

        <p className="login-register-link">
          New to MechSpace? <Link to="/register">Create an account</Link>
        </p>

      </div>
    </main>
  );
}

export default Login;