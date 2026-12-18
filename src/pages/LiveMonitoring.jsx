
import { useState, useEffect, useCallback, useRef } from "react";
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
  HeartPulse,
  Thermometer,
  Zap,
} from "lucide-react";

import { io } from "socket.io-client";
import { API_URL, SOCKET_URL } from "../config/api";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const REFRESH_INTERVAL = 5000;
const ONLINE_THRESHOLD = 30000;
const MAX_CHART_READINGS = 100;

function getPainStatus(level) {
  if (level === null || level === undefined || !Number.isFinite(Number(level))) {
    return { label: "No Reading", className: "low" };
  }

  if (Number(level) <= 3) {
    return { label: "Low Pain", className: "low" };
  }

  if (Number(level) <= 6) {
    return { label: "Moderate Pain", className: "moderate" };
  }

  return { label: "High Pain", className: "high" };
}

function formatPain(level) {
  if (level === null || level === undefined || level === "") {
    return "No reading";
  }

  const number = Number(level);

  return Number.isFinite(number) ? `${number}/10` : "No reading";
}

function formatSensor(value, unit = "") {
  if (value === null || value === undefined || value === "") {
    return "No reading";
  }

  const number = Number(value);

  return Number.isFinite(number) ? `${number}${unit}` : "No reading";
}

function formatReadingTime(value) {
  if (!value) return "No reading";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  return date.toLocaleTimeString();
}

function getReadingTimestamp(reading) {
  const value =
    reading.created_at ||
    reading.createdAt ||
    reading.timestamp;

  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? 0 : timestamp;
}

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
            formatter={(value) => [`${value}/10`, "Pain Level"]}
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
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");

  // Prevent overlapping database requests.
  const requestInProgress = useRef(false);

  const loadMonitoringData = useCallback(async () => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        throw new Error(
          "Administrator login required. Please sign in again."
        );
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [patientsResponse, dashboardResponse] = await Promise.all([
        fetch(`${API_URL}/patients`, {
          method: "GET",
          headers,
        }),

        fetch(`${API_URL}/admin/dashboard`, {
          method: "GET",
          headers,
        }),
      ]);

      const patientsData = await patientsResponse.json();
      const dashboardData = await dashboardResponse.json();

      if (!patientsResponse.ok) {
        throw new Error(
          patientsData.message || "Failed to load registered patients."
        );
      }

      if (!dashboardResponse.ok) {
        throw new Error(
          dashboardData.message || "Failed to load sensor readings."
        );
      }

      const patients = Array.isArray(patientsData.patients)
        ? patientsData.patients
        : [];

      const readings =
        dashboardData.recentReadings ||
        dashboardData.dashboard?.recentReadings ||
        [];

      if (!Array.isArray(readings)) {
        throw new Error("The server returned an invalid sensor readings list.");
      }

      // Group sensor readings by device ID.
      const readingsByDevice = {};

      readings.forEach((reading) => {
        const deviceId = String(
          reading.device_id || reading.deviceId || ""
        ).trim();

        if (!deviceId) return;

        if (!readingsByDevice[deviceId]) {
          readingsByDevice[deviceId] = [];
        }

        readingsByDevice[deviceId].push(reading);
      });

      // Create the device cards using registered patients.
      const registeredDevices = patients.map((patient) => {
        const deviceId = String(
          patient.deviceId || patient.device_id || "Not assigned"
        ).trim();

        const deviceReadings = [
          ...(readingsByDevice[deviceId] || []),
        ];

        // Sort readings from oldest to newest.
        deviceReadings.sort(
          (a, b) =>
            getReadingTimestamp(a) - getReadingTimestamp(b)
        );

        const latestReading =
          deviceReadings.length > 0
            ? deviceReadings[deviceReadings.length - 1]
            : null;

        const latestTimestamp = latestReading
          ? getReadingTimestamp(latestReading)
          : 0;

        const isOnline =
          latestTimestamp > 0 &&
          Date.now() - latestTimestamp <= ONLINE_THRESHOLD;

        const painValue =
          latestReading?.painLevel ??
          latestReading?.pain_level ??
          null;

        const painLevel =
          painValue === null || painValue === ""
            ? null
            : Number(painValue);

        const validPainLevel =
          painLevel !== null && Number.isFinite(painLevel)
            ? painLevel
            : null;

        const heartRate =
          latestReading?.heartRate ??
          latestReading?.heart_rate ??
          null;

        const gsr =
          latestReading?.eda ??
          latestReading?.gsr ??
          null;

        const temperature =
          latestReading?.temperature ?? null;

        const spo2 =
          latestReading?.spo2 ?? null;

        const painCategory =
          latestReading?.painCategory ||
          latestReading?.pain_category ||
          "No reading";

        return {
          id: patient.id,
          deviceId,

          patientId: String(
            patient.patientCode ||
            patient.patient_code ||
            ""
          ),

          painLevel: validPainLevel,

          heartRate,
          gsr,
          temperature,
          spo2,
          painCategory,

          status: isOnline
            ? "Active"
            : latestReading
              ? "Offline"
              : "Registered",

          lastReading: latestReading
            ? formatReadingTime(
                latestReading.createdAt ||
                latestReading.created_at ||
                latestReading.timestamp
              )
            : "No reading",

          patient: {
            fullName:
              patient.fullName ||
              patient.full_name ||
              "Unknown patient",

            nationalId:
              patient.nationalId ||
              patient.national_id ||
              "",

            telephone: patient.telephone || "",

            doctorName:
              patient.attendingDoctor ||
              patient.attending_doctor ||
              "",
          },

          // Keep the latest 100 pain readings for the waveform.
          history: deviceReadings
            .map((reading) => {
              const value =
                reading.painLevel ??
                reading.pain_level;

              if (value === null || value === undefined || value === "") {
                return null;
              }

              const number = Number(value);

              return Number.isFinite(number) ? number : null;
            })
            .filter((value) => value !== null)
            .slice(-MAX_CHART_READINGS),
        };
      });

      setDevices(registeredDevices);
      setLastUpdated(new Date().toLocaleTimeString());
      setError("");

      // Keep the details modal synchronized with new readings.
      setSelectedDevice((previous) => {
        if (!previous) return null;

        return (
          registeredDevices.find(
            (device) => device.id === previous.id
          ) || null
        );
      });
    } catch (err) {
      console.error("Live monitoring error:", err);

      setError(
        err.message || "Unable to load monitoring data."
      );
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let socket = null;

    const token = localStorage.getItem("adminToken");

    if (!token) {
      setError(
        "Administrator login required. Please sign in again."
      );
      setLoading(false);

      return undefined;
    }

    // Initial database load.
    loadMonitoringData();

    // Establish Socket.IO connection.
    socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
    });

    socket.on("connect", () => {
      if (active) {
        setSocketConnected(true);
        console.log("Live monitoring socket connected.");
      }
    });

    socket.on("disconnect", () => {
      if (active) {
        setSocketConnected(false);
        console.log("Live monitoring socket disconnected.");
      }
    });

    socket.on("connect_error", (err) => {
      if (active) {
        setSocketConnected(false);
        console.error("Socket connection error:", err.message);
      }
    });

    // A new ESP32 reading has been saved.
    socket.on("sensor-readings-updated", () => {
      if (active) {
        loadMonitoringData();
      }
    });

    // Backup refresh if Socket.IO is disconnected.
    const interval = setInterval(() => {
      if (active) {
        loadMonitoringData();
      }
    }, REFRESH_INTERVAL);

    return () => {
      active = false;
      clearInterval(interval);

      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
    };
  }, [loadMonitoringData]);

  // Device statistics.
  const activeDevices = devices.filter(
    (device) => device.status === "Active"
  );

  const offlineDevices = devices.filter(
    (device) => device.status === "Offline"
  );

  const highPainCount = devices.filter(
    (device) =>
      device.painLevel !== null &&
      device.painLevel >= 7
  ).length;

  // Search patients and devices.
  const search = searchTerm.toLowerCase().trim();

  const filteredDevices = devices.filter((device) => {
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
            Monitor wearable devices, sensor readings and patients.
          </p>
        </div>

        <div className="live-indicator">
          <span
            className="live-dot"
            style={{
              background: socketConnected ? "#16a6a1" : "#999",
            }}
          />

          {socketConnected ? "LIVE CONNECTION" : "RECONNECTING"}
        </div>
      </div>

      {loading && (
        <p>Loading patients and sensor readings...</p>
      )}

      {error && (
        <div style={{ color: "red", padding: "15px" }}>
          {error}
        </div>
      )}

      <p style={{ fontSize: "12px", color: "#777" }}>
        Last database update: {lastUpdated || "Waiting..."}
      </p>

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
          <p>
            Live sensor readings from registered patient devices.
          </p>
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

              {/* DEVICE HEADER */}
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

                <span
                  className={`connection-status ${
                    device.status === "Active"
                      ? "connected"
                      : "disconnected"
                  }`}
                >
                  {device.status === "Active" ? (
                    <Wifi size={13} />
                  ) : (
                    <WifiOff size={13} />
                  )}

                  {device.status}
                </span>
              </div>

              {/* PAIN LEVEL */}
              <div className="device-pain-section">
                <div>
                  <p>Current Pain Level</p>

                  <div className="pain-number">
                    {formatPain(device.painLevel)}
                  </div>
                </div>

                <span
                  className={`pain-status ${pain.className}`}
                >
                  {pain.label}
                </span>
              </div>

              {/* SENSOR READINGS */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "12px",
                  margin: "15px 0",
                }}
              >

                <div className="sensor-reading-item">
                  <HeartPulse size={18} color="#e45b65" />
                  <div>
                    <small>Heart Rate</small>
                    <strong>
                      {formatSensor(device.heartRate, " BPM")}
                    </strong>
                  </div>
                </div>

                <div className="sensor-reading-item">
                  <Zap size={18} color="#d99b27" />
                  <div>
                    <small>GSR</small>
                    <strong>
                      {formatSensor(device.gsr)}
                    </strong>
                  </div>
                </div>

                <div className="sensor-reading-item">
                  <Thermometer size={18} color="#3186cf" />
                  <div>
                    <small>Temperature</small>
                    <strong>
                      {formatSensor(device.temperature, " °C")}
                    </strong>
                  </div>
                </div>

                <div className="sensor-reading-item">
                  <Activity size={18} color="#16a6a1" />
                  <div>
                    <small>SpO2</small>
                    <strong>
                      {formatSensor(device.spo2, "%")}
                    </strong>
                  </div>
                </div>

              </div>

              {/* WAVEFORM */}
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

              {/* PATIENT INFORMATION */}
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

        {!loading && !error && filteredDevices.length === 0 && (
          <p>No registered devices or matching patients found.</p>
        )}

      </div>

      {/* PATIENT AND DEVICE INFORMATION */}
      <div className="patient-device-section">

        <div className="patient-section-header">
          <div>
            <h2>Patient and Device Information</h2>
            <p>
              See patient assignments and their latest sensor readings.
            </p>
          </div>
        </div>

        <div className="monitor-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search by device ID, patient ID or name..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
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
                <th>Heart Rate</th>
                <th>GSR</th>
                <th>Temperature</th>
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

                  <td>
                    {device.patient.telephone || "N/A"}
                  </td>

                  <td>
                    {formatSensor(device.heartRate, " BPM")}
                  </td>

                  <td>{formatSensor(device.gsr)}</td>

                  <td>
                    {formatSensor(device.temperature, " °C")}
                  </td>

                  <td>{formatPain(device.painLevel)}</td>

                  <td>{device.status}</td>

                </tr>
              ))}

              {!loading &&
                !error &&
                filteredDevices.length === 0 && (
                  <tr>
                    <td colSpan={9}>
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

              <button
                onClick={() => setSelectedDevice(null)}
              >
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
                <strong>Heart Rate:</strong>{" "}
                {formatSensor(selectedDevice.heartRate, " BPM")}
              </p>

              <p>
                <strong>GSR:</strong>{" "}
                {formatSensor(selectedDevice.gsr)}
              </p>

              <p>
                <strong>Temperature:</strong>{" "}
                {formatSensor(selectedDevice.temperature, " °C")}
              </p>

              <p>
                <strong>SpO2:</strong>{" "}
                {formatSensor(selectedDevice.spo2, "%")}
              </p>

              <p>
                <strong>Current Pain:</strong>{" "}
                {formatPain(selectedDevice.painLevel)}
              </p>

              <p>
                <strong>Pain Category:</strong>{" "}
                {selectedDevice.painCategory}
              </p>

              <p>
                <strong>Last Reading:</strong>{" "}
                {selectedDevice.lastReading}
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