require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const fs = require("fs");

const db = require("./config/database");
const frontendDist = path.join(__dirname, "..", "dist");

// Existing route files
const caregiverRoutes = require("./routes/caregiverRoutes");
const doctorRoutes = require("./routes/doctorRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// One HTTP server handles both Express and Socket.IO.
const server = http.createServer(app);

// ==========================================
// 1. SOCKET.IO CONFIGURATION
// ==========================================

const io = new Server(server, {
    cors: {
        origin: true,
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Only authenticated dashboard users can connect.
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error("Authentication required."));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!["admin", "doctor", "caregiver"].includes(decoded.role)) {
            return next(new Error("Unauthorized dashboard role."));
        }

        socket.user = decoded;
        next();

    } catch (error) {
        next(new Error("Invalid or expired dashboard token."));
    }
});

io.on("connection", (socket) => {
    console.log(
        `Dashboard connected: ${socket.user.role}, ID: ${socket.user.id}`
    );

    socket.on("disconnect", () => {
        console.log("Dashboard disconnected.");
    });
});

// ==========================================
// 2. MIDDLEWARE
// ==========================================

app.use(
    cors({
        origin: true,
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "x-device-key"
        ]
    })
);

app.use(express.json());

// ==========================================
// 3. CHECK ENVIRONMENT CONFIGURATION
// ==========================================

if (!process.env.JWT_SECRET) {
    console.error("ERROR: JWT_SECRET is missing from backend/.env");
    process.exit(1);
}

if (!process.env.DEVICE_API_KEY) {
    console.error("ERROR: DEVICE_API_KEY is missing from backend/.env");
    process.exit(1);
}

// ==========================================
// 4. CAREGIVER AND DOCTOR ROUTES
// ==========================================

app.use("/api/caregivers", caregiverRoutes);
app.use("/api/doctors", doctorRoutes);

// ==========================================
// 5. HOME ROUTE
// ==========================================

app.get("/", (req, res) => {
    if (fs.existsSync(frontendDist)) {
        return res.sendFile(path.join(frontendDist, "index.html"));
    }

    res.json({
        success: true,
        message: "Smart Wearable Pain Monitoring System API is running."
    });
});

// ==========================================
// 6. DATABASE HEALTH CHECK
// ==========================================

app.get("/api/health", async (req, res) => {
    try {
        await db.execute("SELECT 1");

        return res.json({
            success: true,
            message: "Backend and database connected successfully.",
            database: "painlevel"
        });

    } catch (error) {
        console.error("Health check error:", error);

        return res.status(500).json({
            success: false,
            message: "Database connection failed."
        });
    }
});

// ==========================================
// 7. ADMINISTRATOR AUTHENTICATION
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
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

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
// 8. ADMIN LOGIN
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
            [String(username).trim()]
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
            { expiresIn: "30d" }
        );

        return res.json({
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

        return res.status(500).json({
            success: false,
            message: "Administrator login failed."
        });
    }
});

//
// ==========================================
// 9. REGISTER PATIENT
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
        } = req.body || {};

        const code = String(patientCode || patientId || "").trim();
        const name = String(fullName || "").trim();
        const device = String(deviceId || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();

        // Validate required fields
        if (!code || !name || !device || !cleanEmail) {
            return res.status(400).json({
                success: false,
                message: "Patient code, full name, device ID and email are required."
            });
        }

        // Validate email
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Validate age
        let patientAge = null;

        if (age !== undefined && age !== null && age !== "") {
            patientAge = Number(age);

            if (
                !Number.isInteger(patientAge) ||
                patientAge < 1 ||
                patientAge > 120
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid patient age."
                });
            }
        }

        // Check patient code only
        const [existingPatients] = await db.execute(
            `SELECT id
             FROM patients
             WHERE patient_code = ?
             LIMIT 1`,
            [code]
        );

        if (existingPatients.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This patient code already exists. Please use another code."
            });
        }

        // Register patient
        const [result] = await db.execute(
            `INSERT INTO patients (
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
                code,
                name,
                nationalId ? String(nationalId).trim() : null,
                telephone ? String(telephone).trim() : null,
                cleanEmail,
                device,
                attendingDoctor ? String(attendingDoctor).trim() : null,
                patientAge,
                gender || null
            ]
        );

        console.log("Patient registered successfully:", {
            patientId: result.insertId,
            patientCode: code,
            deviceId: device
        });

        return res.status(201).json({
            success: true,
            message: "Patient registered successfully.",
            patient: {
                id: result.insertId,
                patientCode: code,
                fullName: name,
                nationalId: nationalId || null,
                telephone: telephone || null,
                email: cleanEmail,
                deviceId: device,
                attendingDoctor: attendingDoctor || null,
                age: patientAge,
                gender: gender || null
            }
        });

    } catch (error) {
        console.error("PATIENT REGISTRATION DATABASE ERROR:");
        console.error("Error code:", error.code);
        console.error("Error message:", error.sqlMessage || error.message);

        // Identify the actual database duplicate error
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A duplicate value already exists in the database. Check the patient code, national ID and device ID."
            });
        }

        if (error.code === "ER_BAD_FIELD_ERROR") {
            return res.status(500).json({
                success: false,
                message: "The patients table is missing a required database column. Check your database structure."
            });
        }

        if (error.code === "ER_NO_SUCH_TABLE") {
            return res.status(500).json({
                success: false,
                message: "The patients table was not found in the connected database."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Patient registration failed. Check the backend terminal for the database error."
        });
    }
});

// ==========================================
// 10. GET ALL ACTIVE PATIENTS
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

        return res.json({
            success: true,
            count: patients.length,
            patients
        });

    } catch (error) {
        console.error("Get patients error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve patients."
        });
    }
});

// ==========================================
// 11. ADMIN DASHBOARD STATISTICS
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
        p.patient_code AS patientCode,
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
     ORDER BY sr.created_at DESC, sr.id DESC
     LIMIT 5000`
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

        return res.json({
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

        return res.status(500).json({
            success: false,
            message: "Failed to load administrator dashboard."
        });
    }
});

// ==========================================
// 12. ESP32 SENSOR READINGS API
// POST /api/sensor-readings
// ==========================================

app.post("/api/sensor-readings", async (req, res) => {
    try {
        // 1. Verify the ESP32 device API key.
        const deviceKey = req.headers["x-device-key"];

        if (
            !process.env.DEVICE_API_KEY ||
            deviceKey !== process.env.DEVICE_API_KEY
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid device authorization."
            });
        }

        // 2. Read the data sent by the ESP32.
        const {
            patient_id,
            device_id,
            heart_rate,
            temperature,
            eda,
            pain_level,
            pain_category
        } = req.body || {};

        const patientId = Number(patient_id);
        const deviceId = String(device_id || "").trim();

        if (
            !Number.isInteger(patientId) ||
            patientId <= 0 ||
            !deviceId
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid patient_id and device_id are required."
            });
        }

        // 3. Validate numeric readings.
        function readNumber(value, field, min, max) {
            if (value === null || value === undefined || value === "") {
                return null;
            }

            const number = Number(value);

            if (
                !Number.isFinite(number) ||
                number < min ||
                number > max
            ) {
                throw new Error("Invalid " + field + " reading.");
            }

            return number;
        }

        const heartRate = readNumber(
            heart_rate,
            "heart_rate",
            0,
            250
        );

        const gsr = readNumber(
            eda,
            "eda",
            0,
            4095
        );

        const temp = readNumber(
            temperature,
            "temperature",
            -55,
            125
        );

        const painLevel = readNumber(
            pain_level,
            "pain_level",
            0,
            10
        );

        const category = pain_category
            ? String(pain_category).trim().toUpperCase()
            : null;

        if (
            category !== null &&
            !["NORMAL", "MEDIUM", "HIGH"].includes(category)
        ) {
            return res.status(400).json({
                success: false,
                message: "Pain category must be NORMAL, MEDIUM, or HIGH."
            });
        }

        // 4. Confirm that this device is actively assigned
        // to this patient and that the patient is active.
        const [assignments] = await db.execute(
            `SELECT
                p.id,
                p.full_name
             FROM device_patient_assignments dpa
             INNER JOIN patients p
                ON p.id = dpa.patient_id
             WHERE dpa.device_id = ?
               AND dpa.patient_id = ?
               AND dpa.is_active = 1
               AND p.is_active = 1
             LIMIT 1`,
            [deviceId, patientId]
        );

        if (assignments.length === 0) {
            return res.status(403).json({
                success: false,
                message: "This device is not actively assigned to this patient."
            });
        }

        const patientName = assignments[0].full_name;

        // 5. Save sensor readings in the database.
        // SpO2 is not included because the current ESP32 payload
        // does not send it. Its database value remains NULL.
        const [result] = await db.execute(
            `INSERT INTO sensor_readings
            (
                patient_id,
                device_id,
                heart_rate,
                temperature,
                eda,
                pain_level,
                pain_category
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                patientId,
                deviceId,
                heartRate,
                temp,
                gsr,
                painLevel,
                category
            ]
        );

        // 6. Notify connected dashboards that a new reading
        // has been saved. The notification contains no medical
        // readings. Dashboards must retrieve data through their
        // own authorized API endpoints.
        io.emit("sensor-readings-updated", {
            updatedAt: new Date().toISOString()
        });

        console.log("New sensor reading saved:", {
            readingId: result.insertId,
            patientId,
            deviceId,
            patientName
        });

        return res.status(201).json({
            success: true,
            message: "Sensor readings saved successfully.",
            readingId: result.insertId,
            patientId,
            deviceId
        });

    } catch (error) {
        console.error("ESP32 sensor API error:", error);

        if (
            error.message &&
            error.message.startsWith("Invalid ")
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to save sensor readings."
        });
    }
});

// ==========================================
// 13. HANDLE UNKNOWN API ROUTES
// ==========================================

app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// Serve the built frontend from the backend when a production build exists.
if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.use((req, res, next) => {
        if (req.method === "GET" && req.accepts("html") && !req.path.startsWith("/api")) {
            return res.sendFile(path.join(frontendDist, "index.html"));
        }
        return next();
    });
}

// ==========================================
// 14. GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {
    console.error("Server error:", error);

    if (res.headersSent) {
        return next(error);
    }

    return res.status(500).json({
        success: false,
        message: "An unexpected server error occurred."
    });
});

// ==========================================
// 15. START SERVER
// ==========================================

server.listen(PORT, "0.0.0.0", () => {
    console.log("-----------------------------------------");
    console.log("SMART WEARABLE PAIN MONITORING SYSTEM");
    console.log("-----------------------------------------");
    console.log(`Server listening on LAN port ${PORT}`);
    console.log(`API: http://localhost:${PORT}`);
    console.log(`LAN API: http://<this-PC-LAN-IP>:${PORT}`);
    console.log(`Health: http://localhost:${PORT}/api/health`);
    console.log("Socket.IO: ENABLED");
    console.log("-----------------------------------------");
});