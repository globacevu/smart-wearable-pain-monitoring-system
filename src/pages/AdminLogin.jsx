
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
import { API_URL } from "../config/api";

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

      // Read response safely before parsing JSON.
      const responseText = await response.text();

      let data = {};

      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(
            `Server returned an invalid response (HTTP ${response.status}). Check your backend login route.`
          );
        }
      }

      if (!response.ok) {
        throw new Error(
          data.message || `Login failed. Server status: ${response.status}`
        );
      }

      if (!data.success) {
        throw new Error(data.message || "Login failed.");
      }

      if (!data.token) {
        throw new Error("Login token was not returned by the server.");
      }

      if (!data.admin) {
        throw new Error("Administrator information was not returned by the server.");
      }

      // Save authentication information.
      localStorage.setItem("adminToken", data.token);
      localStorage.setItem("adminUser", JSON.stringify(data.admin));

      onLogin(data.admin);

    } catch (err) {
      console.error("Admin login error:", err);

      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to the backend. Check that your backend is running on port 5001."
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
          <span>SMART WEARABLE PAIN LEVEL MONITORING</span>
          <h1>Administrator Login</h1>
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
        </div>

      </div>
    </div>
  );
}

export default AdminLogin;