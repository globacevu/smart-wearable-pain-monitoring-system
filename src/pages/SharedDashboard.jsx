
import React, { useState, useEffect, useCallback } from "react";

const API = "http://localhost:5000/api";

export default function SharedDashboard({ onLogout }) {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState("overview");
  const [search, setSearch] = useState("");

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const role = String(user.role || user.userType || "").toLowerCase();
  const name =
    user.fullName || user.full_name || user.username || "Staff";

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please log in again.");
      }

      if (role !== "doctor" && role !== "caregiver") {
        throw new Error("Invalid user role. Please log in again.");
      }

      const endpoint =
        role === "doctor"
          ? `${API}/doctors/all-patients`
          : `${API}/caregivers/all-patients`;

      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load patients.");
      }

      setPatients(Array.isArray(data.patients) ? data.patients : []);
    } catch (err) {
      setError(err.message);
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    if (onLogout) onLogout();
    else window.location.href = "/";
  }

  const cell = (value) =>
    value === null || value === undefined || value === ""
      ? "Not provided"
      : String(value);

  // Support both snake_case and camelCase API fields.
  const patientField = (patient, snakeCase, camelCase) =>
    patient[snakeCase] ?? patient[camelCase];

  const filtered = patients.filter((p) => {
    const value = search.toLowerCase();

    return [
      patientField(p, "patient_code", "patientCode"),
      patientField(p, "full_name", "fullName"),
      patientField(p, "device_id", "deviceId"),
      p.telephone,
      p.email,
    ].some((field) =>
      String(field || "").toLowerCase().includes(value)
    );
  });

  // Open Gmail Compose with the registered patient email.
  function patientEmailLink(email) {
    const address = String(email || "").trim();

    if (!address) {
      return <span>Not provided</span>;
    }

    const gmailUrl =
      "https://mail.google.com/mail/?view=cm&fs=1&to=" +
      encodeURIComponent(address);

    return (
      <a
        href={gmailUrl}
        target="_blank"
        rel="noopener noreferrer"
        title="Compose an email to this patient in Gmail"
        style={{
          color: "#2563eb",
          textDecoration: "underline",
          cursor: "pointer",
          fontWeight: "500",
        }}
      >
        {address}
      </a>
    );
  }

  return (
    <div className="shared-dashboard">
      <aside className="dashboard-sidebar">
        <h2>PAIN MONITOR</h2>
        <p>Health Monitoring System</p>
        <p>{name}</p>
        <p>{role === "doctor" ? "Doctor" : "Caregiver"}</p>

        <nav>
          <button onClick={() => setPage("overview")}>
            Overview
          </button>

          <button onClick={() => setPage("patients")}>
            Patients
          </button>

          <button onClick={() => setPage("alerts")}>
            Pain Alerts
          </button>

          {role === "doctor" && (
            <button onClick={() => setPage("reports")}>
              Reports
            </button>
          )}
        </nav>

        <button onClick={logout}>Logout</button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>
              {page === "overview" ? "Dashboard Overview" :
               page === "patients" ? "Patient Management" :
               page === "alerts" ? "Pain Alerts" : "Reports"}
            </h1>

            <p>Welcome, {name}</p>
          </div>

          <button onClick={loadPatients} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </button>
        </header>

        {error && <p className="error-message">{error}</p>}

        {page === "overview" && (
          <div className="stats-grid">
            <div className="stat-card blue">
              <h3>Total Registered Patients</h3>
              <h2>{patients.length}</h2>
            </div>

            <div className="stat-card red">
              <h3>High Pain Alerts</h3>
              <p>No sensor readings available</p>
            </div>
          </div>
        )}

        {(page === "overview" || page === "patients") && (
          <div className="dashboard-panel">
            <h2>Patient Information</h2>

            <input
              type="text"
              placeholder="Search patients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {loading ? (
              <p>Loading patients...</p>
            ) : filtered.length === 0 ? (
              <p>No patients found.</p>
            ) : (
              <div
                className="table-container"
                style={{ overflowX: "auto" }}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Patient Code</th>
                      <th>Full Name</th>
                      <th>National ID</th>
                      <th>Telephone</th>
                      <th>Email / Send Message</th>
                      <th>Device ID</th>
                      <th>Age</th>
                      <th>Gender</th>
                      <th>Attending Doctor</th>
                      <th>Registration Date</th>
                      <th>Pain Level</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((p) => (
                      <tr key={p.id}>
                        <td>
                          {cell(patientField(p, "patient_code", "patientCode"))}
                        </td>

                        <td>
                          {cell(patientField(p, "full_name", "fullName"))}
                        </td>

                        <td>
                          {cell(patientField(p, "national_id", "nationalId"))}
                        </td>

                        <td>{cell(p.telephone)}</td>

                        <td>{patientEmailLink(p.email)}</td>

                        <td>
                          {cell(patientField(p, "device_id", "deviceId"))}
                        </td>

                        <td>{cell(p.age)}</td>

                        <td>{cell(p.gender)}</td>

                        <td>
                          {cell(
                            patientField(
                              p,
                              "attending_doctor",
                              "attendingDoctor"
                            )
                          )}
                        </td>

                        <td>
                          {cell(patientField(p, "created_at", "createdAt"))}
                        </td>

                        <td>No reading</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {page === "alerts" && (
          <div className="dashboard-panel">
            <h2>Pain Alerts</h2>
            <p>No sensor readings available.</p>
          </div>
        )}

        {page === "reports" && role === "doctor" && (
          <div className="dashboard-panel">
            <h2>Patient Monitoring Summary</h2>
            <p>Total registered patients: {patients.length}</p>
            <p>Average pain level: No reading</p>
          </div>
        )}
      </main>
    </div>
  );
}
