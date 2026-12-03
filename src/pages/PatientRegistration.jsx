
import { useState } from "react";
import {
  UserPlus,
  User,
  CreditCard,
  Phone,
  Mail,
  Activity,
  Stethoscope,
  Save,
  RotateCcw,
  CheckCircle,
  AlertCircle
} from "lucide-react";

const API_URL = "http://localhost:5000/api";

function PatientRegistration() {
  const initialFormData = {
    patientId: "",
    fullName: "",
    nationalId: "",
    telephone: "",
    email: "",
    deviceId: "",
    doctorName: ""
  };

  const [formData, setFormData] = useState(initialFormData);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [loading, setLoading] = useState(false);

  const getAdminToken = () => {
    return (
      localStorage.getItem("adminToken") ||
      localStorage.getItem("token") ||
      localStorage.getItem("authToken") ||
      localStorage.getItem("painlevelToken")
    );
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value
    }));

    setMessage("");
    setMessageType("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const emptyField = Object.values(formData).some(
      (value) => !value.trim()
    );

    if (emptyField) {
      setMessage("Please complete all required fields.");
      setMessageType("error");
      return;
    }

    const email = formData.email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("Please enter a valid email address.");
      setMessageType("error");
      return;
    }

    const token = getAdminToken();

    if (!token) {
      setMessage(
        "Administrator login token not found. Please sign in again."
      );
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/patients`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          patientCode: formData.patientId.trim(),
          fullName: formData.fullName.trim(),
          nationalId: formData.nationalId.trim(),
          telephone: formData.telephone.trim(),
          email: email,
          deviceId: formData.deviceId.trim(),
          attendingDoctor: formData.doctorName.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Patient registration failed."
        );
      }

      setFormData({ ...initialFormData });

      setMessage(
        "Patient registered successfully! The patient's email address has also been saved."
      );

      setMessageType("success");

    } catch (error) {
      console.error("Patient registration error:", error);

      setMessage(error.message || "Unable to register patient.");
      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({ ...initialFormData });
    setMessage("");
    setMessageType("");
  };

  return (
    <div className="registration-page">

      <div className="registration-heading">
        <div>
          <h2>Register New Patient</h2>
          <p>
            Enter the patient's personal information and
            assign a wearable monitoring device.
          </p>
        </div>

        <div className="registration-heading-icon">
          <UserPlus size={25} />
        </div>
      </div>

      <form
        className="registration-form"
        onSubmit={handleSubmit}
      >

        <div className="form-section-title">
          <User size={19} />
          <h3>Patient Information</h3>
        </div>

        <div className="form-grid">

          <div className="form-group">
            <label>Patient ID <span>*</span></label>
            <div className="input-wrapper">
              <User size={18} />
              <input
                type="text"
                name="patientId"
                value={formData.patientId}
                onChange={handleChange}
                placeholder="Enter patient ID"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Full Name <span>*</span></label>
            <div className="input-wrapper">
              <User size={18} />
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="Enter patient's full name"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>National ID <span>*</span></label>
            <div className="input-wrapper">
              <CreditCard size={18} />
              <input
                type="text"
                name="nationalId"
                value={formData.nationalId}
                onChange={handleChange}
                placeholder="Enter national ID"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Telephone Number <span>*</span></label>
            <div className="input-wrapper">
              <Phone size={18} />
              <input
                type="tel"
                name="telephone"
                value={formData.telephone}
                onChange={handleChange}
                placeholder="+250 7XX XXX XXX"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Patient Email Address <span>*</span></label>
            <div className="input-wrapper">
              <Mail size={18} />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="patient@gmail.com"
                autoComplete="email"
                required
              />
            </div>
            <small>
              Notifications from caregivers and doctors will be sent to this email.
            </small>
          </div>

        </div>

        <div className="form-divider"></div>

        <div className="form-section-title">
          <Activity size={19} />
          <h3>Device Assignment</h3>
        </div>

        <div className="form-grid">

          <div className="form-group">
            <label>Wearable Device ID <span>*</span></label>
            <div className="input-wrapper">
              <Activity size={18} />
              <input
                type="text"
                name="deviceId"
                value={formData.deviceId}
                onChange={handleChange}
                placeholder="Enter device ID"
                required
              />
            </div>
            <small>
              Enter the unique ID of the patient's device.
            </small>
          </div>

          <div className="form-group">
            <label>Attending Doctor <span>*</span></label>
            <div className="input-wrapper">
              <Stethoscope size={18} />
              <input
                type="text"
                name="doctorName"
                value={formData.doctorName}
                onChange={handleChange}
                placeholder="Enter doctor's name"
                required
              />
            </div>
          </div>

        </div>

        {message && (
          <div className={`form-message ${messageType}`}>
            {messageType === "success" ? (
              <CheckCircle size={19} />
            ) : (
              <AlertCircle size={19} />
            )}
            <span>{message}</span>
          </div>
        )}

        <div className="form-actions">

          <button
            type="button"
            className="reset-button"
            onClick={handleReset}
            disabled={loading}
          >
            <RotateCcw size={17} />
            Clear Form
          </button>

          <button
            type="submit"
            className="register-button"
            disabled={loading}
          >
            <Save size={18} />
            {loading ? "Saving Patient..." : "Register Patient"}
          </button>

        </div>

      </form>

    </div>
  );
}

export default PatientRegistration;
