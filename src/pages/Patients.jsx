
import { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  Eye,
  Watch,
  Phone,
  Stethoscope,
  User,
  RefreshCw,
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

function Patients({ onSessionExpired }) {
  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // LOAD PATIENTS FROM MYSQL DATABASE
  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        throw new Error(
          "Administrator login token not found. Please sign in again."
        );
      }

      const response = await fetch(`${API_URL}/patients`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("adminToken");
        onSessionExpired();
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to retrieve patients.");
      }

      const formattedPatients = (data.patients || []).map((patient) => ({
        id: patient.id,
        patientId: patient.patientCode,
        fullName: patient.fullName || "",
        nationalId: patient.nationalId || "",
        telephone: patient.telephone || "",
        doctorName: patient.attendingDoctor || "",
        deviceId: patient.deviceId || "",
        deviceStatus: patient.deviceStatus || "Offline",
      }));

      setPatients(formattedPatients);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const activePatients = patients.filter(
    (patient) => patient.deviceStatus === "Active"
  );

  const filteredPatients = patients.filter((patient) => {
    const search = searchTerm.toLowerCase();

    return (
      patient.fullName.toLowerCase().includes(search) ||
      patient.patientId.toLowerCase().includes(search) ||
      patient.deviceId.toLowerCase().includes(search) ||
      patient.telephone.toLowerCase().includes(search)
    );
  });

  return (
    <div className="patients-page">

      {/* PAGE HEADER */}
      <div className="patients-header">
        <div>
          <h1>Patient Management</h1>
          <p>
            View and manage patients registered in the
            Smart Wearable Pain Monitoring System.
          </p>
        </div>

        <div className="patients-header-icon">
          <Users size={28} />
        </div>
      </div>

      {/* STATISTICS */}
      <div className="patients-stats">

        <div className="patient-stat-card">
          <div className="patient-stat-icon purple">
            <Users size={23} />
          </div>
          <div>
            <p>Total Patients</p>
            <h2>{patients.length}</h2>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon green">
            <Watch size={23} />
          </div>
          <div>
            <p>Active Devices</p>
            <h2>{activePatients.length}</h2>
          </div>
        </div>

        <div className="patient-stat-card">
          <div className="patient-stat-icon orange">
            <Phone size={23} />
          </div>
          <div>
            <p>Offline Devices</p>
            <h2>{patients.length - activePatients.length}</h2>
          </div>
        </div>

      </div>

      {/* PATIENT TABLE */}
      <div className="patients-table-card">

        <div className="patients-table-heading">
          <div>
            <h2>Registered Patients</h2>
            <p>
              Patient information and assigned wearable devices.
            </p>
          </div>

          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <span className="patient-total">
              {patients.length} Patients
            </span>

            <button
              type="button"
              onClick={fetchPatients}
              title="Refresh patients"
              disabled={loading}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {/* SEARCH */}
        <div className="patients-search">
          <Search size={19} />
          <input
            type="text"
            placeholder="Search patient name, ID, telephone or device..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        {/* LOADING */}
        {loading && (
          <p style={{ padding: "20px" }}>
            Loading patients from database...
          </p>
        )}

        {/* ERROR */}
        {!loading && error && (
          <div style={{ padding: "20px", color: "red" }}>
            <p>{error}</p>
            <button type="button" onClick={fetchPatients}>
              Try Again
            </button>
          </div>
        )}

        {/* TABLE */}
        {!loading && !error && (
          <div className="patients-table-wrapper">
            <table className="patients-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Patient ID</th>
                  <th>Telephone</th>
                  <th>Assigned Device</th>
                  <th>Attending Doctor</th>
                  <th>Device Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredPatients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <div className="patient-name-cell">
                        <div className="patient-avatar">
                          {patient.fullName.charAt(0)}
                        </div>
                        <strong>{patient.fullName}</strong>
                      </div>
                    </td>

                    <td>{patient.patientId}</td>
                    <td>{patient.telephone || "N/A"}</td>

                    <td>
                      <span className="patient-device-id">
                        <Watch size={14} />
                        {patient.deviceId}
                      </span>
                    </td>

                    <td>{patient.doctorName || "N/A"}</td>

                    <td>
                      <span
                        className={`patient-device-status ${
                          patient.deviceStatus === "Active"
                            ? "active"
                            : "offline"
                        }`}
                      >
                        {patient.deviceStatus}
                      </span>
                    </td>

                    <td>
                      <button
                        className="patient-view-button"
                        onClick={() => setSelectedPatient(patient)}
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredPatients.length === 0 && (
                  <tr>
                    <td colSpan="7" className="no-patients">
                      No patients found in the database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PATIENT DETAILS */}
      {selectedPatient && (
        <div
          className="patient-modal-overlay"
          onClick={() => setSelectedPatient(null)}
        >
          <div
            className="patient-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="patient-modal-header">
              <h2>Patient Details</h2>

              <button onClick={() => setSelectedPatient(null)}>
                ×
              </button>
            </div>

            <div className="patient-modal-profile">
              <div className="patient-modal-avatar">
                {selectedPatient.fullName.charAt(0)}
              </div>

              <div>
                <h3>{selectedPatient.fullName}</h3>
                <p>{selectedPatient.patientId}</p>
              </div>
            </div>

            <div className="patient-detail-list">
              <p>
                <User size={17} />
                <strong>National ID:</strong>
                {selectedPatient.nationalId || "N/A"}
              </p>

              <p>
                <Phone size={17} />
                <strong>Telephone:</strong>
                {selectedPatient.telephone || "N/A"}
              </p>

              <p>
                <Watch size={17} />
                <strong>Device ID:</strong>
                {selectedPatient.deviceId}
              </p>

              <p>
                <Stethoscope size={17} />
                <strong>Doctor:</strong>
                {selectedPatient.doctorName || "N/A"}
              </p>

              <p>
                <Watch size={17} />
                <strong>Device Status:</strong>
                {selectedPatient.deviceStatus}
              </p>
            </div>

            <button
              className="patient-modal-close"
              onClick={() => setSelectedPatient(null)}
            >
              Close Details
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default Patients;
