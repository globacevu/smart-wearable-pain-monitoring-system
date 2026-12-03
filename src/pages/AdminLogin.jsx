
import { useState } from "react";
import {
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  HeartPulse,
  AlertCircle,
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Login failed.");
      }

      if (!data.token) {
        throw new Error("Login token was not returned by the server.");
      }

      // Save the real backend authentication token.
      localStorage.setItem("adminToken", data.token);

      // Save administrator information.
      localStorage.setItem("adminUser", JSON.stringify(data.admin));

      onLogin(data.admin);

    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to the server. Please check that your backend is running."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">

        <div className="admin-login-logo">
          <HeartPulse size={34} />
        </div>

        <div className="admin-login-heading">
          <span>SMART WEARABLE PAIN MONITORING</span>
          <h1>Administrator Login</h1>
          <p>
            Sign in to access the system administration dashboard.
          </p>
        </div>

        <div className="admin-security-message">
          <ShieldCheck size={19} />
          <span>Restricted administrator access</span>
        </div>

        <form onSubmit={handleSubmit} className="admin-login-form">

          <div className="admin-login-field">
            <label>Username</label>

            <div className="admin-input-wrapper">
              <User size={19} />

              <input
                type="text"
                placeholder="Enter administrator username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="admin-login-field">
            <label>Password</label>

            <div className="admin-input-wrapper">
              <Lock size={19} />

              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="admin-login-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >
            <Lock size={18} />
            {loading ? "Signing in..." : "Sign In to Admin Dashboard"}
          </button>

        </form>

        <div className="admin-login-footer">
          <ShieldCheck size={16} />
          Authorized administrators only
        </div>

      </div>
    </div>
  );
}

export default AdminLogin;
