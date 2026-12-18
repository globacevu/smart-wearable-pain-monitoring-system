
import React, { useState, useEffect, useCallback } from "react";

import { API_URL as API } from "../config/api";
const REFRESH_INTERVAL = 2000;

export default function SharedDashboard({ onLogout }) {
  const [patients, setPatients] = useState([]);
  const [readings, setReadings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [sensorLoading, setSensorLoading] = useState(true);

  const [error, setError] = useState("");
  const [sensorError, setSensorError] = useState("");

  const [page, setPage] = useState("overview");
  const [search, setSearch] = useState("");

  const [lastUpdated, setLastUpdated] = useState(null);

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const role = String(
    user.role || user.userType || ""
  ).toLowerCase();

  const name =
    user.fullName ||
    user.full_name ||
    user.username ||
    "Staff";

  // ==========================================
  // GET LOGIN TOKEN
  // ==========================================

  const getToken = () => {
    return localStorage.getItem("token");
  };

  // ==========================================
  // LOAD PATIENTS
  // ==========================================

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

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
        throw new Error(
          data.message || "Failed to load patients."
        );
      }

      setPatients(
        Array.isArray(data.patients) ? data.patients : []
      );
    } catch (err) {
      setError(err.message);
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [role]);

  // ==========================================
  // LOAD SENSOR READINGS
  // ==========================================

  const loadSensorReadings = useCallback(async () => {
    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const endpoint =
        role === "doctor"
          ? `${API}/doctors/sensor-readings`
          : `${API}/caregivers/sensor-readings`;

      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to load sensor readings."
        );
      }

      setReadings(
        Array.isArray(data.readings) ? data.readings : []
      );

      setSensorError("");
      setLastUpdated(new Date());
    } catch (err) {
      setSensorError(err.message);
    } finally {
      setSensorLoading(false);
    }
  }, [role]);

  // ==========================================
  // AUTOMATIC DATA REFRESH
  // ==========================================

  useEffect(() => {
    loadPatients();
    loadSensorReadings();

    const interval = setInterval(() => {
      loadSensorReadings();
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [loadPatients, loadSensorReadings]);

  // ==========================================
  // MANUAL REFRESH
  // ==========================================

  async function refreshDashboard() {
    await Promise.all([
      loadPatients(),
      loadSensorReadings(),
    ]);
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    if (onLogout) {
      onLogout();
    } else {
      window.location.href = "/";
    }
  }

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  const cell = (value) =>
    value === null ||
    value === undefined ||
    value === ""
      ? "Not provided"
      : String(value);

  const patientField = (patient, snakeCase, camelCase) =>
    patient[snakeCase] ?? patient[camelCase];

  const formatNumber = (value, suffix = "") => {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return "--";
    }

    const number = Number(value);

    return Number.isFinite(number)
      ? `${number}${suffix}`
      : "--";
  };

  const formatDate = (value) => {
    if (!value) return "--";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleString();
  };

  // ==========================================
  // MATCH PATIENT WITH SENSOR READING
  // ==========================================

  const getPatientReading = (patientId) => {
    return readings.find(
      (reading) =>
        Number(reading.patientId ?? reading.patient_id) ===
        Number(patientId)
    );
  };

  // ==========================================
  // PAIN CATEGORY
  // ==========================================

  const getPainCategory = (reading) => {
    if (!reading) return "No Reading";

    if (
      reading.painCategory ||
      reading.pain_category
    ) {
      return String(
        reading.painCategory || reading.pain_category
      );
    }

    const level = Number(
      reading.painLevel ?? reading.pain_level
    );

    if (!Number.isFinite(level)) return "No Reading";

    if (level >= 7) return "High";
    if (level >= 4) return "Medium";

    return "Normal";
  };

  const getPainColor = (category) => {
    const value = String(category).toLowerCase();

    if (value === "high") return "#dc2626";
    if (value === "medium") return "#d97706";
    if (value === "normal") return "#16a34a";

    return "#64748b";
  };

  const getPainLevel = (reading) => {
    if (!reading) return "--";

    return formatNumber(
      reading.painLevel ?? reading.pain_level,
      " / 10"
    );
  };

  // ==========================================
  // SEARCH PATIENTS
  // ==========================================

  const filtered = patients.filter((p) => {
    const value = search.toLowerCase();

    return [
      patientField(p, "patient_code", "patientCode"),
      patientField(p, "full_name", "fullName"),
      patientField(p, "device_id", "deviceId"),
      p.telephone,
      p.email,
    ].some((field) =>
      String(field || "")
        .toLowerCase()
        .includes(value)
    );
  });

  // ==========================================
  // PATIENT EMAIL LINK
  // ==========================================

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

  // ==========================================
  // PATIENT SMS LINK
  // ==========================================

  function patientSmsLink(telephone) {
    const number = String(telephone || "").trim();

    if (!number) {
      return <span>Not provided</span>;
    }

    const smsUrl = `sms:${number}`;

    return (
      <a
        href={smsUrl}
        title="Send an SMS to this patient"
        style={{
          color: "#16a34a",
          textDecoration: "underline",
          cursor: "pointer",
          fontWeight: "600",
        }}
      >
        {number}
      </a>
    );
  }

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const highPainCount = readings.filter((reading) => {
    return getPainCategory(reading).toLowerCase() === "high";
  }).length;

  const mediumPainCount = readings.filter((reading) => {
    return getPainCategory(reading).toLowerCase() === "medium";
  }).length;

  const normalPainCount = readings.filter((reading) => {
    return getPainCategory(reading).toLowerCase() === "normal";
  }).length;

  const validPainLevels = readings
    .map((reading) =>
      Number(reading.painLevel ?? reading.pain_level)
    )
    .filter(
      (value) => Number.isFinite(value) && value >= 0
    );

  const averagePain =
    validPainLevels.length > 0
      ? (
          validPainLevels.reduce((total, value) => total + value, 0) /
          validPainLevels.length
        ).toFixed(1)
      : "--";

  // ==========================================
  // PAIN ALERT PATIENTS
  // ==========================================

  const alertReadings = readings.filter((reading) => {
    const category = getPainCategory(reading).toLowerCase();

    return category === "high" || category === "medium";
  });

  // ==========================================
  // RENDER DASHBOARD
  // ==========================================

  return (
    <div className="shared-dashboard">

      {/* SIDEBAR */}

      <aside className="dashboard-sidebar">
        <h2>PAIN MONITOR</h2>

        <p>Health Monitoring System</p>

        <p>{name}</p>

        <p>
          {role === "doctor" ? "Doctor" : "Caregiver"}
        </p>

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

        <button onClick={logout}>
          Logout
        </button>
      </aside>

      {/* MAIN DASHBOARD */}

      <main className="dashboard-main">

        {/* HEADER */}

        <header className="dashboard-header">
          <div>
            <h1>
              {page === "overview"
                ? "Dashboard Overview"
                : page === "patients"
                ? "Patient Management"
                : page === "alerts"
                ? "Pain Alerts"
                : "Reports"}
            </h1>

            <p>Welcome, {name}</p>

            <p
              style={{
                fontSize: "13px",
                color: "#64748b",
              }}
            >
              Sensor monitoring automatically refreshes every 2 seconds.
            </p>
          </div>

          <button
            onClick={refreshDashboard}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </header>

        {error && (
          <p className="error-message">
            {error}
          </p>
        )}

        {/* SENSOR CONNECTION STATUS */}

        <div
          style={{
            margin: "15px 0",
            padding: "12px 16px",
            borderRadius: "8px",
            background: "#f1f5f9",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <span>
            <strong>Sensor data:</strong>{" "}
            {sensorError
              ? "Connection error"
              : sensorLoading
              ? "Loading readings..."
              : "Connected to readings API"}
          </span>

          <span style={{ color: "#64748b" }}>
            Last dashboard update:{" "}
            {lastUpdated
              ? lastUpdated.toLocaleTimeString()
              : "Waiting..."}
          </span>
        </div>

        {sensorError && (
          <p className="error-message">
            Sensor readings: {sensorError}
          </p>
        )}

        {/* OVERVIEW */}

        {page === "overview" && (
          <>
            <div className="stats-grid">

              <div className="stat-card blue">
                <h3>Total Registered Patients</h3>
                <h2>{patients.length}</h2>
              </div>

              <div className="stat-card red">
                <h3>High Pain Alerts</h3>
                <h2>{highPainCount}</h2>
              </div>

              <div className="stat-card">
                <h3>Medium Pain</h3>
                <h2>{mediumPainCount}</h2>
              </div>

              <div className="stat-card">
                <h3>Normal Pain</h3>
                <h2>{normalPainCount}</h2>
              </div>

              <div className="stat-card">
                <h3>Average Pain Level</h3>
                <h2>{averagePain} / 10</h2>
              </div>

              <div className="stat-card">
                <h3>Patients Sending Readings</h3>
                <h2>{readings.length}</h2>
              </div>

            </div>
          </>
        )}

        {/* PATIENT INFORMATION */}

        {(page === "overview" || page === "patients") && (
          <div className="dashboard-panel">

            <h2>Patient Information and Live Sensor Readings</h2>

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
                style={{
                  overflowX: "auto",
                }}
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

                      <th>Heart Rate (BPM)</th>
                      <th>SpO2 (%)</th>
                      <th>GSR / EDA</th>
                      <th>Temperature (°C)</th>
                      <th>Pain Level</th>
                      <th>Pain Category</th>
                      <th>Last Sensor Reading</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((p) => {
                      const reading = getPatientReading(p.id);

                      const category = getPainCategory(reading);

                      return (
                        <tr key={p.id}>

                          <td>
                            {cell(
                              patientField(
                                p,
                                "patient_code",
                                "patientCode"
                              )
                            )}
                          </td>

                          <td>
                            {cell(
                              patientField(
                                p,
                                "full_name",
                                "fullName"
                              )
                            )}
                          </td>

                          <td>
                            {cell(
                              patientField(
                                p,
                                "national_id",
                                "nationalId"
                              )
                            )}
                          </td>

                          <td>
                            {patientSmsLink(p.telephone)}
                          </td>

                          <td>
                            {patientEmailLink(p.email)}
                          </td>

                          <td>
                            {cell(
                              patientField(
                                p,
                                "device_id",
                                "deviceId"
                              )
                            )}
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
                            {cell(
                              patientField(
                                p,
                                "created_at",
                                "createdAt"
                              )
                            )}
                          </td>

                          <td>
                            {reading
                              ? formatNumber(reading.heartRate ?? reading.heart_rate)
                              : "--"}
                          </td>

                          <td>
                            {reading
                              ? formatNumber(reading.spo2, "%")
                              : "--"}
                          </td>

                          <td>
                            {reading
                              ? formatNumber(reading.eda)
                              : "--"}
                          </td>

                          <td>
                            {reading
                              ? formatNumber(reading.temperature, " °C")
                              : "--"}
                          </td>

                          <td>
                            <strong>
                              {getPainLevel(reading)}
                            </strong>
                          </td>

                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "5px 10px",
                                borderRadius: "15px",
                                color: "#ffffff",
                                backgroundColor: getPainColor(category),
                                fontWeight: "600",
                                fontSize: "12px",
                              }}
                            >
                              {category}
                            </span>
                          </td>

                          <td>
                            {reading
                              ? formatDate(reading.createdAt ?? reading.created_at)
                              : "No reading yet"}
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PAIN ALERTS */}

        {page === "alerts" && (
          <div className="dashboard-panel">

            <h2>Pain Alerts</h2>

            {sensorLoading ? (
              <p>Loading sensor readings...</p>
            ) : alertReadings.length === 0 ? (
              <p>
                No medium or high pain alerts currently available.
              </p>
            ) : (
              <div
                className="table-container"
                style={{ overflowX: "auto" }}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Patient Name</th>
                      <th>Patient Code</th>
                      <th>Device ID</th>
                      <th>Heart Rate</th>
                      <th>GSR / EDA</th>
                      <th>Pain Level</th>
                      <th>Category</th>
                      <th>Reading Time</th>
                    </tr>
                  </thead>

                  <tbody>
                    {alertReadings.map((reading) => (
                      <tr key={reading.id}>

                        <td>
                          {cell(reading.patientName)}
                        </td>

                        <td>
                          {cell(reading.patientCode)}
                        </td>

                        <td>
                          {cell(reading.deviceId)}
                        </td>

                        <td>
                          {formatNumber(reading.heartRate)} BPM
                        </td>

                        <td>
                          {formatNumber(reading.eda)}
                        </td>

                        <td>
                          {getPainLevel(reading)}
                        </td>

                        <td>
                          <strong
                            style={{
                              color: getPainColor(
                                getPainCategory(reading)
                              ),
                            }}
                          >
                            {getPainCategory(reading)}
                          </strong>
                        </td>

                        <td>
                          {formatDate(reading.createdAt)}
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* DOCTOR REPORTS */}

        {page === "reports" && role === "doctor" && (
          <div className="dashboard-panel">

            <h2>Patient Monitoring Summary</h2>

            <p>
              Total registered patients: {patients.length}
            </p>

            <p>
              Patients sending readings: {readings.length}
            </p>

            <p>
              High pain alerts: {highPainCount}
            </p>

            <p>
              Medium pain: {mediumPainCount}
            </p>

            <p>
              Normal pain: {normalPainCount}
            </p>

            <p>
              Average pain level: {averagePain} / 10
            </p>

            <p>
              Last sensor update:{" "}
              {lastUpdated
                ? lastUpdated.toLocaleString()
                : "No update yet"}
            </p>

          </div>
        )}

      </main>
    </div>
  );
}