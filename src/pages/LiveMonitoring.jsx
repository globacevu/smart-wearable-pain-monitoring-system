import { useState, useEffect } from "react";
import {
  Activity,
  Watch,
  User,
  Users,
  Wifi,
  WifiOff,
  Clock,
  AlertTriangle,
  Search,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const API_URL = "http://localhost:5000/api";

// PAIN STATUS
function getPainStatus(level) {
  if (level === null || level === undefined) {
    return { label: "No Reading", className: "low" };
  }

  if (level <= 3) {
    return { label: "Low Pain", className: "low" };
  }

  if (level <= 6) {
    return { label: "Moderate Pain", className: "moderate" };
  }

  return { label: "High Pain", className: "high" };
}

// DISPLAY PAIN VALUE
function formatPain(level) {
  return level === null || level === undefined
    ? "No reading"
    : `${level}/10`;
}

// PAIN WAVEFORM
function DeviceWaveform({ history }) {
  const chartData = history.map((value, index) => ({
    time: index + 1,
    pain: value,
  }));

  if (chartData.length === 0) {
    return (
      <div className="device-waveform">
        No sensor readings available.
      </div>
    );
  }

  return (
    <div className="device-waveform">
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={chartData}>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#edf1f5"
          />

          <XAxis dataKey="time" hide />

          <YAxis domain={[0, 10]} hide />

          <Tooltip
            formatter={(value) => [
              `${value}/10`,
              "Pain Level",
            ]}
          />

          <Line
            type="monotone"
            dataKey="pain"
            stroke="#16a6a1"
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 5 }}
            isAnimationActive={true}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function LiveMonitoring() {
  const [devices, setDevices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // LOAD REGISTERED PATIENTS FROM MYSQL
  useEffect(() => {
    let active = true;

    async function fetchPatients() {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          throw new Error(
            "Administrator login required. Please sign in again."
          );
        }

        const response = await fetch(`${API_URL}/patients`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to load patients."
          );
        }

        const patients = Array.isArray(data.patients)
          ? data.patients
          : [];

        const registeredDevices = patients.map((patient) => ({
          id: patient.id,
          deviceId: String(patient.deviceId || "Not assigned"),
          patientId: String(patient.patientCode || ""),
          painLevel: null,
          status: "Registered",
          lastReading: "No reading",
          patient: {
            fullName: patient.fullName || "",
            nationalId: patient.nationalId || "",
            telephone: patient.telephone || "",
            doctorName: patient.attendingDoctor || "",
          },
          history: [],
        }));

        if (active) {
          setDevices(registeredDevices);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load patients.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchPatients();

    const interval = setInterval(fetchPatients, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // REGISTERED DOES NOT MEAN CONNECTED
  const activeDevices = devices.filter(
    (device) => device.status === "Active"
  );

  const offlineDevices = devices.filter(
    (device) => device.status === "Offline"
  );

  const highPainCount = devices.filter(
    (device) =>
      device.painLevel !== null && device.painLevel >= 7
  ).length;

  // SEARCH PATIENTS
  const filteredDevices = devices.filter((device) => {
    const search = searchTerm.toLowerCase().trim();

    return (
      device.deviceId.toLowerCase().includes(search) ||
      device.patientId.toLowerCase().includes(search) ||
      device.patient.fullName.toLowerCase().includes(search)
    );
  });

  return (
    <div className="live-monitoring-page">
      {/* PAGE HEADER */}
      <div className="monitoring-header">
        <div>
          <h1>Live Device Monitoring</h1>
          <p>
            Monitor registered wearable devices and their patients.
          </p>
        </div>

        <div className="live-indicator">
          <span className="live-dot"></span>
          DATABASE MONITORING
        </div>
      </div>

      {loading && (
        <p>Loading registered patients from the database...</p>
      )}

      {error && (
        <div style={{ color: "red", padding: "15px" }}>
          {error}
        </div>
      )}

      {/* STATISTICS */}
      <div className="monitoring-stats">
        <div className="monitor-stat-card">
          <div className="monitor-stat-icon teal">
            <Watch size={23} />
          </div>
          <div>
            <p>Active Devices</p>
            <h2>{activeDevices.length}</h2>
          </div>
        </div>

        <div className="monitor-stat-card">
          <div className="monitor-stat-icon gray">
            <WifiOff size={23} />
          </div>
          <div>
            <p>Offline Devices</p>
            <h2>{offlineDevices.length}</h2>
          </div>
        </div>

        <div className="monitor-stat-card">
          <div className="monitor-stat-icon red">
            <AlertTriangle size={23} />
          </div>
          <div>
            <p>High Pain Alerts</p>
            <h2>{highPainCount}</h2>
          </div>
        </div>

        <div className="monitor-stat-card">
          <div className="monitor-stat-icon blue">
            <Users size={23} />
          </div>
          <div>
            <p>Registered Devices</p>
            <h2>{devices.length}</h2>
          </div>
        </div>
      </div>

      {/* DEVICE CARDS */}
      <div className="monitor-section-heading">
        <div>
          <h2>Registered Wearable Devices</h2>
          <p>Patient information from the database.</p>
        </div>
        <span className="active-count">
          {devices.length} Registered
        </span>
      </div>

      <div className="device-grid">
        {filteredDevices.map((device) => {
          const pain = getPainStatus(device.painLevel);

          return (
            <div className="device-card" key={device.id}>
              <div className="device-card-header">
                <div className="device-name">
                  <div className="device-icon">
                    <Watch size={22} />
                  </div>

                  <div>
                    <h3>{device.deviceId}</h3>
                    <p>{device.patientId}</p>
                  </div>
                </div>

                <span className="connection-status disconnected">
                  <WifiOff size={13} />
                  {device.status}
                </span>
              </div>

              <div className="device-pain-section">
                <div>
                  <p>Current Pain Level</p>
                  <div className="pain-number">
                    {formatPain(device.painLevel)}
                  </div>
                </div>

                <span className={`pain-status ${pain.className}`}>
                  {pain.label}
                </span>
              </div>

              <div className="device-wave-heading">
                <span>
                  <Activity size={15} />
                  Pain Level Waveform
                </span>

                <span className="wave-time">
                  <Clock size={13} />
                  {device.lastReading}
                </span>
              </div>

              <DeviceWaveform history={device.history} />

              <div className="device-card-footer">
                <div>
                  <User size={15} />
                  <span>{device.patient.fullName}</span>
                </div>

                <button
                  onClick={() => setSelectedDevice(device)}
                >
                  View Details
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* PATIENT AND DEVICE INFORMATION */}
      <div className="patient-device-section">
        <div className="patient-section-header">
          <div>
            <h2>Patient and Device Information</h2>
            <p>
              See which patient is assigned to each wearable device.
            </p>
          </div>
        </div>

        <div className="monitor-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search by device ID, patient ID or name..."
            value={searchTerm}
            onChange={(event) =>
              setSearchTerm(event.target.value)
            }
          />
        </div>

        <div className="patient-table-wrapper">
          <table className="patient-device-table">
            <thead>
              <tr>
                <th>Device ID</th>
                <th>Patient ID</th>
                <th>Patient Name</th>
                <th>Telephone</th>
                <th>Attending Doctor</th>
                <th>Current Pain</th>
                <th>Device Status</th>
              </tr>
            </thead>

            <tbody>
              {filteredDevices.map((device) => (
                <tr key={device.id}>
                  <td>
                    <strong>{device.deviceId}</strong>
                  </td>
                  <td>{device.patientId}</td>
                  <td>{device.patient.fullName}</td>
                  <td>{device.patient.telephone || "N/A"}</td>
                  <td>{device.patient.doctorName || "N/A"}</td>
                  <td>{formatPain(device.painLevel)}</td>
                  <td>{device.status}</td>
                </tr>
              ))}

              {!loading && !error && filteredDevices.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    No matching registered patients found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEVICE DETAILS MODAL */}
      {selectedDevice && (
        <div
          className="device-modal-overlay"
          onClick={() => setSelectedDevice(null)}
        >
          <div
            className="device-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="device-modal-header">
              <h2>Device Information</h2>
              <button onClick={() => setSelectedDevice(null)}>
                ×
              </button>
            </div>

            <h3>{selectedDevice.deviceId}</h3>

            <div className="device-modal-details">
              <p>
                <strong>Patient ID:</strong>{" "}
                {selectedDevice.patientId}
              </p>

              <p>
                <strong>Patient Name:</strong>{" "}
                {selectedDevice.patient.fullName}
              </p>

              <p>
                <strong>National ID:</strong>{" "}
                {selectedDevice.patient.nationalId || "N/A"}
              </p>

              <p>
                <strong>Telephone:</strong>{" "}
                {selectedDevice.patient.telephone || "N/A"}
              </p>

              <p>
                <strong>Doctor:</strong>{" "}
                {selectedDevice.patient.doctorName || "N/A"}
              </p>

              <p>
                <strong>Device Status:</strong>{" "}
                {selectedDevice.status}
              </p>

              <p>
                <strong>Current Pain:</strong>{" "}
                {formatPain(selectedDevice.painLevel)}
              </p>
            </div>

            <button
              className="modal-close-button"
              onClick={() => setSelectedDevice(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default LiveMonitoring;