
import { useEffect, useState } from "react";

import {
  Users,
  Watch,
  Activity,
  AlertTriangle,
  ShieldCheck,
  Server,
  Database,
  Wifi,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  HeartPulse,
  Bell,
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

const defaultStatistics = {
  totalPatients: 0,
  totalCaregivers: 0,
  activeAssignments: 0,
  totalAlerts: 0,
  openAlerts: 0,
  highAlerts: 0,
  totalReadings: 0,
  pendingNotifications: 0,
};

function formatDate(date) {
  if (!date) return "Unknown";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "Unknown";

  return parsedDate.toLocaleString();
}

function displayValue(value, suffix = "") {
  if (value === null || value === undefined || value === "") {
    return "N/A";
  }

  return `${value}${suffix}`;
}

function AdminDashboard() {
  const [statistics, setStatistics] = useState(defaultStatistics);

  const [recentReadings, setRecentReadings] = useState([]);
  const [recentAlerts, setRecentAlerts] = useState([]);

  const [backendConnected, setBackendConnected] = useState(false);
  const [databaseConnected, setDatabaseConnected] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = async (isAutomatic = false) => {
    try {
      if (!isAutomatic) {
        setRefreshing(true);
      }

      const token = localStorage.getItem("adminToken");

      if (!token) {
        setError("Administrator session not found. Please log in again.");
        return;
      }

      // CHECK BACKEND AND DATABASE
      try {
        const healthResponse = await fetch(`${API_URL}/health`);
        const healthData = await healthResponse.json();

        setBackendConnected(healthResponse.ok);

        // Your backend health route returns success: true
        setDatabaseConnected(
          healthResponse.ok && healthData.success === true
        );
      } catch (healthError) {
        console.error("Health check error:", healthError);
        setBackendConnected(false);
        setDatabaseConnected(false);
      }

      // GET DASHBOARD INFORMATION
      const response = await fetch(`${API_URL}/admin/dashboard`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("adminToken");
        setError("Your administrator session has expired. Please log in again.");
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to retrieve dashboard information."
        );
      }

      // SAFELY READ STATISTICS
      const receivedStatistics =
        data.statistics ||
        data.stats ||
        data.data?.statistics ||
        {};

      setStatistics({
        ...defaultStatistics,
        ...receivedStatistics,
      });

      // SAFELY READ RECENT INFORMATION
      setRecentReadings(
        Array.isArray(data.recentReadings)
          ? data.recentReadings
          : []
      );

      setRecentAlerts(
        Array.isArray(data.recentAlerts)
          ? data.recentAlerts
          : []
      );

      setError("");

    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError(err.message || "Failed to connect to the backend.");

    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // LOAD DATA AND REFRESH EVERY 10 SECONDS
  useEffect(() => {
    loadDashboard();

    const interval = setInterval(() => {
      loadDashboard(true);
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  // DASHBOARD STATISTICS
  const systemStats = [
    {
      title: "Total Patients",
      value: statistics.totalPatients,
      description: "Active registered patients",
      icon: Users,
      color: "blue",
    },
    {
      title: "Total Caregivers",
      value: statistics.totalCaregivers,
      description: "Active caregivers",
      icon: Watch,
      color: "green",
    },
    {
      title: "High Pain Alerts",
      value: statistics.highAlerts,
      description: "Open high-severity alerts",
      icon: AlertTriangle,
      color: "red",
    },
    {
      title: "Sensor Readings",
      value: statistics.totalReadings,
      description: "Total recorded readings",
      icon: Activity,
      color: "purple",
    },
    {
      title: "Active Assignments",
      value: statistics.activeAssignments,
      description: "Caregiver-patient assignments",
      icon: HeartPulse,
      color: "blue",
    },
    {
      title: "Pending Notifications",
      value: statistics.pendingNotifications,
      description: "Notifications awaiting delivery",
      icon: Bell,
      color: "green",
    },
  ];

  return (
    <div className="admin-dashboard">

      {/* PAGE HEADING */}
      <div className="admin-page-header">
        <div>
          <h1>System Administration</h1>
          <p>
            Manage patients, caregivers, doctors, wearable devices,
            pain alerts and system activity.
          </p>
        </div>

        <div className="admin-status">
          <span
            className="admin-status-dot"
            style={{
              backgroundColor: backendConnected ? "#22c55e" : "#ef4444",
            }}
          ></span>

          {backendConnected
            ? "Live System Overview"
            : "Connection unavailable"}
        </div>
      </div>

      {/* REFRESH BUTTON */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "15px",
        }}
      >
        <button
          onClick={() => loadDashboard()}
          disabled={refreshing}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 16px",
            borderRadius: "8px",
            border: "1px solid #ddd",
            cursor: refreshing ? "not-allowed" : "pointer",
          }}
        >
          <RefreshCw size={17} />
          {refreshing ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="admin-notice">
          <AlertTriangle size={21} />

          <div>
            <strong>Dashboard connection message</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* LOADING */}
      {loading && (
        <p style={{ padding: "15px" }}>
          Loading dashboard information...
        </p>
      )}

      {/* STATISTICS */}
      <div className="admin-stats-grid">
        {systemStats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="admin-stat-card" key={stat.title}>
              <div className={`admin-stat-icon ${stat.color}`}>
                <Icon size={24} />
              </div>

              <div className="admin-stat-content">
                <p>{stat.title}</p>
                <h2>{stat.value ?? 0}</h2>
                <span>{stat.description}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* SYSTEM HEALTH */}
      <div className="admin-section">
        <div className="admin-section-heading">
          <div>
            <h2>System Health</h2>
            <p>Current backend and database connection status.</p>
          </div>

          <span className="admin-health-label">Live status</span>
        </div>

        <div className="system-health-grid">

          {/* BACKEND */}
          <div className="health-card">
            <div className="health-card-top">
              <div className="health-icon server">
                <Server size={22} />
              </div>

              <span className="health-status">
                {backendConnected ? (
                  <>
                    <CheckCircle size={15} />
                    Connected
                  </>
                ) : (
                  <>
                    <XCircle size={15} />
                    Offline
                  </>
                )}
              </span>
            </div>

            <h3>Backend Server</h3>
            <p>
              {backendConnected
                ? "Backend server is responding."
                : "Backend server is not responding."}
            </p>
          </div>

          {/* DATABASE */}
          <div className="health-card">
            <div className="health-card-top">
              <div className="health-icon database">
                <Database size={22} />
              </div>

              <span className="health-status">
                {databaseConnected ? (
                  <>
                    <CheckCircle size={15} />
                    Connected
                  </>
                ) : (
                  <>
                    <XCircle size={15} />
                    Disconnected
                  </>
                )}
              </span>
            </div>

            <h3>MySQL Database</h3>
            <p>
              {databaseConnected
                ? "Painlevel database is connected."
                : "Database connection is unavailable."}
            </p>
          </div>

          {/* WEARABLE DATA */}
          <div className="health-card">
            <div className="health-card-top">
              <div className="health-icon connection">
                <Wifi size={22} />
              </div>

              <span className="health-status">
                {statistics.totalReadings > 0 ? (
                  <>
                    <CheckCircle size={15} />
                    Data recorded
                  </>
                ) : (
                  <>
                    <XCircle size={15} />
                    No readings
                  </>
                )}
              </span>
            </div>

            <h3>Wearable Monitoring</h3>
            <p>
              {statistics.totalReadings > 0
                ? `${statistics.totalReadings} sensor readings recorded.`
                : "No sensor readings received yet."}
            </p>
          </div>

        </div>
      </div>

      {/* RECENT ALERTS AND READINGS */}
      <div className="admin-bottom-grid">

        {/* RECENT PAIN ALERTS */}
        <div className="admin-panel">
          <div className="admin-panel-header">
            <div>
              <h2>Recent Pain Alerts</h2>
              <p>Latest alerts recorded in the database.</p>
            </div>

            <AlertTriangle size={21} />
          </div>

          <div className="activity-list">
            {recentAlerts.length === 0 ? (
              <p style={{ padding: "15px" }}>
                No pain alerts recorded yet.
              </p>
            ) : (
              recentAlerts.map((alert) => (
                <div
                  className="admin-activity-item"
                  key={alert.id}
                >
                  <div className="activity-icon red">
                    <AlertTriangle size={19} />
                  </div>

                  <div className="activity-details">
                    <h4>{alert.alertType || "Pain Alert"}</h4>

                    <p>
                      {alert.patientName || `Patient ${alert.patientId}`}
                      {" — "}
                      {alert.message}
                    </p>

                    <p>
                      Severity: {alert.severity || "Unknown"}
                      {" | "}
                      Status: {alert.status || "Unknown"}
                    </p>
                  </div>

                  <span className="activity-time">
                    {formatDate(alert.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* RECENT SENSOR READINGS */}
        <div className="admin-panel">
          <div className="admin-panel-header">
            <div>
              <h2>Recent Sensor Readings</h2>
              <p>Latest patient monitoring information.</p>
            </div>

            <Activity size={21} />
          </div>

          <div className="activity-list">
            {recentReadings.length === 0 ? (
              <p style={{ padding: "15px" }}>
                No sensor readings received yet.
              </p>
            ) : (
              recentReadings.map((reading) => (
                <div
                  className="admin-activity-item"
                  key={reading.id}
                >
                  <div className="activity-icon purple">
                    <HeartPulse size={19} />
                  </div>

                  <div className="activity-details">
                    <h4>
                      {reading.patientName ||
                        `Patient ${reading.patientId}`}
                    </h4>

                    <p>
                      Heart rate: {displayValue(reading.heartRate, " bpm")}
                      {" | "}
                      SpO₂: {displayValue(reading.spo2, "%")}
                    </p>

                    <p>
                      Temperature: {displayValue(reading.temperature, " °C")}
                      {" | "}
                      Pain: {displayValue(reading.painLevel, "/10")}
                    </p>

                    <p>
                      Category: {reading.painCategory || "N/A"}
                    </p>
                  </div>

                  <span className="activity-time">
                    {formatDate(reading.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* ADMINISTRATOR INFORMATION */}
      <div className="admin-panel" style={{ marginTop: "20px" }}>
        <div className="admin-panel-header">
          <div>
            <h2>Administrator Information</h2>
            <p>System administration account.</p>
          </div>

          <ShieldCheck size={22} />
        </div>

        <div className="admin-profile">
          <div className="admin-profile-avatar">
            <ShieldCheck size={30} />
          </div>

          <h3>System Administrator</h3>
          <span>Administrator Role</span>
        </div>

        <div className="admin-information-list">
          <div>
            <span>Account type</span>
            <strong>Administrator</strong>
          </div>

          <div>
            <span>Access level</span>
            <strong>Full access</strong>
          </div>

          <div>
            <span>System</span>
            <strong>SmartPain</strong>
          </div>

          <div>
            <span>Active assignments</span>
            <strong>{statistics.activeAssignments}</strong>
          </div>

          <div>
            <span>Open pain alerts</span>
            <strong>{statistics.openAlerts}</strong>
          </div>
        </div>
      </div>

      {/* DEVELOPMENT NOTICE */}
      <div className="admin-notice">
        <Clock size={21} />

        <div>
          <strong>Live database integration</strong>

          <p>
            Dashboard statistics, pain alerts and sensor readings
            are retrieved from the MySQL database through the
            Node.js backend. Information refreshes automatically
            every 10 seconds. Wearable connection status will
            require actual device communication.
          </p>
        </div>
      </div>

    </div>
  );
}

export default AdminDashboard;