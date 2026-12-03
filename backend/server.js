
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const db = require("./config/database");

// Import existing and new routes
const caregiverRoutes = require("./routes/caregiverRoutes");
const doctorRoutes = require("./routes/doctorRoutes");

const app = express();

const PORT = Number(process.env.PORT) || 5000;

// ==========================================
// 1. MIDDLEWARE
// ==========================================

app.use(
    cors({
        origin: [
            "http://localhost:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:5174"
        ],
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.use(express.json());

// ==========================================
// 2. CAREGIVER AND DOCTOR ROUTES
// ==========================================

app.use("/api/caregivers", caregiverRoutes);
app.use("/api/doctors", doctorRoutes);

// ==========================================
// 3. HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Smart Wearable Pain Monitoring System API is running."
    });
});

// ==========================================
// 4. HEALTH CHECK
// ==========================================

app.get("/api/health", async (req, res) => {
    try {
        await db.execute("SELECT 1");

        res.json({
            success: true,
            message: "Backend and database connected successfully."
        });

    } catch (error) {
        console.error("Health check error:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed."
        });
    }
});

// ==========================================
// 5. ADMINISTRATOR AUTHENTICATION
// ==========================================

function verifyAdmin(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Administrator authorization token is required."
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (decoded.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator access required."
            });
        }

        req.admin = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
}

// ==========================================
// 6. ADMIN LOGIN
// POST /api/auth/login
// ==========================================

app.post("/api/auth/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required."
            });
        }

        const [admins] = await db.execute(
            `SELECT id, username, password_hash
             FROM admin_users
             WHERE username = ?
             LIMIT 1`,
            [username.trim()]
        );

        if (admins.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Incorrect username or password."
            });
        }

        const admin = admins[0];

        const passwordMatch = await bcrypt.compare(
            password,
            admin.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Incorrect username or password."
            });
        }

        const token = jwt.sign(
            {
                id: admin.id,
                username: admin.username,
                role: "admin"
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "8h"
            }
        );

        res.json({
            success: true,
            message: "Administrator login successful!",
            token,
            admin: {
                id: admin.id,
                username: admin.username,
                role: "admin"
            }
        });

    } catch (error) {
        console.error("Admin login error:", error);

        res.status(500).json({
            success: false,
            message: "Administrator login failed."
        });
    }
});

// ==========================================
// 7. REGISTER PATIENT
// EMAIL IS REQUIRED
// POST /api/patients
// ==========================================

app.post("/api/patients", verifyAdmin, async (req, res) => {
    try {
        const {
            patientCode,
            patientId,
            fullName,
            nationalId,
            telephone,
            email,
            deviceId,
            attendingDoctor,
            age,
            gender
        } = req.body;

        const code = patientCode || patientId;

        if (!code || !fullName || !deviceId || !email) {
            return res.status(400).json({
                success: false,
                message: "Patient code, full name, device ID and email are required."
            });
        }

        const cleanEmail = String(email).trim().toLowerCase();

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        if (age !== undefined && age !== null && age !== "") {
            if (
                !Number.isInteger(Number(age)) ||
                Number(age) < 1 ||
                Number(age) > 120
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid patient age."
                });
            }
        }

        const [result] = await db.execute(
            `INSERT INTO patients
            (
                patient_code,
                full_name,
                national_id,
                telephone,
                email,
                device_id,
                attending_doctor,
                age,
                gender
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                String(code).trim(),
                String(fullName).trim(),
                nationalId || null,
                telephone || null,
                cleanEmail,
                String(deviceId).trim(),
                attendingDoctor || null,
                age ? Number(age) : null,
                gender || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Patient registered successfully. Email address saved.",
            patient: {
                id: result.insertId,
                patientCode: code,
                fullName: fullName,
                telephone: telephone || null,
                email: cleanEmail,
                deviceId: deviceId
            }
        });

    } catch (error) {
        console.error("Patient registration error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This patient code, national ID, or device ID already exists."
            });
        }

        res.status(500).json({
            success: false,
            message: "Patient registration failed."
        });
    }
});

// ==========================================
// 8. GET ALL ACTIVE PATIENTS
// EMAIL INCLUDED
// GET /api/patients
// ==========================================

app.get("/api/patients", verifyAdmin, async (req, res) => {
    try {
        const [patients] = await db.execute(
            `SELECT
                id,
                patient_code AS patientCode,
                full_name AS fullName,
                national_id AS nationalId,
                telephone,
                email,
                device_id AS deviceId,
                attending_doctor AS attendingDoctor,
                age,
                gender,
                is_active AS isActive,
                created_at AS createdAt
             FROM patients
             WHERE is_active = 1
             ORDER BY id DESC`
        );

        res.json({
            success: true,
            count: patients.length,
            patients
        });

    } catch (error) {
        console.error("Get patients error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve patients."
        });
    }
});

// ==========================================
// 9. ADMIN DASHBOARD STATISTICS
// GET /api/admin/dashboard
// ==========================================

app.get("/api/admin/dashboard", verifyAdmin, async (req, res) => {
    try {
        const [
            [patientRows],
            [caregiverRows],
            [assignmentRows],
            [alertRows],
            [openAlertRows],
            [highAlertRows],
            [readingRows],
            [notificationRows],
            [recentReadings],
            [recentAlerts]
        ] = await Promise.all([
            db.execute(
                "SELECT COUNT(*) AS total FROM patients WHERE is_active = 1"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM caregivers WHERE is_active = 1"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM caregiver_assignments WHERE is_active = 1"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM alerts"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM alerts WHERE status = 'open'"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM alerts WHERE severity = 'high' AND status = 'open'"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM sensor_readings"
            ),

            db.execute(
                "SELECT COUNT(*) AS total FROM notifications WHERE status = 'pending'"
            ),

            db.execute(
                `SELECT
                    sr.id,
                    sr.patient_id AS patientId,
                    p.full_name AS patientName,
                    sr.device_id AS deviceId,
                    sr.heart_rate AS heartRate,
                    sr.spo2,
                    sr.temperature,
                    sr.eda,
                    sr.pain_level AS painLevel,
                    sr.pain_category AS painCategory,
                    sr.created_at AS createdAt
                 FROM sensor_readings sr
                 LEFT JOIN patients p ON p.id = sr.patient_id
                 ORDER BY sr.created_at DESC
                 LIMIT 10`
            ),

            db.execute(
                `SELECT
                    a.id,
                    a.patient_id AS patientId,
                    p.full_name AS patientName,
                    a.alert_type AS alertType,
                    a.message,
                    a.severity,
                    a.status,
                    a.created_at AS createdAt
                 FROM alerts a
                 LEFT JOIN patients p ON p.id = a.patient_id
                 ORDER BY a.created_at DESC
                 LIMIT 10`
            )
        ]);

        res.json({
            success: true,
            stats: {
                totalPatients: patientRows[0].total,
                totalCaregivers: caregiverRows[0].total,
                activeAssignments: assignmentRows[0].total,
                totalAlerts: alertRows[0].total,
                openAlerts: openAlertRows[0].total,
                highAlerts: highAlertRows[0].total,
                totalReadings: readingRows[0].total,
                pendingNotifications: notificationRows[0].total
            },
            recentReadings,
            recentAlerts
        });

    } catch (error) {
        console.error("Admin dashboard error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to load administrator dashboard."
        });
    }
});

// ==========================================
// 10. START SERVER
// ==========================================

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
