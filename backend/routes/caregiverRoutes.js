
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const db = require("../config/database");
const router = express.Router();

// ==========================================
// 1. VERIFY ADMINISTRATOR
// ==========================================

function verifyAdmin(req, res, next) {
    const auth = req.headers.authorization;

    if (!auth || !auth.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Administrator token required."
        });
    }

    try {
        const token = auth.split(" ")[1];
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
            message: "Invalid or expired administrator token."
        });
    }
}

// ==========================================
// 2. VERIFY CAREGIVER
// ==========================================

async function verifyCaregiver(req, res, next) {
    const auth = req.headers.authorization;

    if (!auth || !auth.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Caregiver token required."
        });
    }

    try {
        const token = auth.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== "caregiver") {
            return res.status(403).json({
                success: false,
                message: "Caregiver access required."
            });
        }

        const caregiverId = decoded.id || decoded.caregiverId;

        if (!caregiverId) {
            return res.status(401).json({
                success: false,
                message: "Invalid caregiver token."
            });
        }

        const [rows] = await db.execute(
            `SELECT id FROM caregivers
             WHERE id = ? AND is_active = 1`,
            [caregiverId]
        );

        if (rows.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Caregiver account is inactive or missing."
            });
        }

        req.caregiver = {
            ...decoded,
            id: caregiverId
        };

        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid token or caregiver verification failed."
        });
    }
}

// ==========================================
// 3. REGISTER CAREGIVER
// ==========================================

router.post("/register", verifyAdmin, async (req, res) => {
    try {
        const {
            fullName,
            username,
            telephone,
            email,
            password
        } = req.body;

        if (
            !fullName ||
            !username ||
            !telephone ||
            !email ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all caregiver fields."
            });
        }

        const cleanName = String(fullName).trim();
        const cleanUsername = String(username).trim();
        const cleanTelephone = String(telephone).trim();
        const cleanEmail = String(email).trim();

        if (
            !cleanName ||
            !cleanUsername ||
            !cleanTelephone ||
            !cleanEmail
        ) {
            return res.status(400).json({
                success: false,
                message: "Caregiver fields cannot be empty."
            });
        }

        const [existing] = await db.execute(
            `SELECT id FROM caregivers WHERE username = ?`,
            [cleanUsername]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Username already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const [result] = await db.execute(
            `INSERT INTO caregivers
                (full_name, username, telephone, email,
                 password_hash, is_active)
             VALUES (?, ?, ?, ?, ?, 1)`,
            [
                cleanName,
                cleanUsername,
                cleanTelephone,
                cleanEmail,
                passwordHash
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Caregiver registered successfully.",
            caregiver: {
                id: result.insertId,
                fullName: cleanName,
                username: cleanUsername,
                telephone: cleanTelephone,
                email: cleanEmail
            }
        });
    } catch (error) {
        console.error("Caregiver registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to register caregiver."
        });
    }
});

// ==========================================
// 4. CAREGIVER LOGIN
// ==========================================

router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required."
            });
        }

        const [rows] = await db.execute(
            `SELECT id, full_name, username, telephone,
                    email, password_hash, is_active
             FROM caregivers
             WHERE username = ? AND is_active = 1
             LIMIT 1`,
            [String(username).trim()]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        const caregiver = rows[0];

        const validPassword = await bcrypt.compare(
            password,
            caregiver.password_hash
        );

        if (!validPassword) {
            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        const token = jwt.sign(
            {
                id: caregiver.id,
                role: "caregiver"
            },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        return res.json({
            success: true,
            message: "Caregiver login successful.",
            token,
            caregiver: {
                id: caregiver.id,
                fullName: caregiver.full_name,
                username: caregiver.username,
                telephone: caregiver.telephone,
                email: caregiver.email,
                role: "caregiver"
            },
            user: {
                id: caregiver.id,
                fullName: caregiver.full_name,
                username: caregiver.username,
                role: "caregiver"
            }
        });
    } catch (error) {
        console.error("Caregiver login error:", error);

        return res.status(500).json({
            success: false,
            message: "Caregiver login failed."
        });
    }
});

// ==========================================
// 5. CAREGIVER PROFILE
// ==========================================

router.get("/me", verifyCaregiver, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT id, full_name AS fullName, username,
                    telephone, email, is_active AS isActive
             FROM caregivers
             WHERE id = ? AND is_active = 1`,
            [req.caregiver.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Caregiver not found."
            });
        }

        return res.json({
            success: true,
            caregiver: {
                ...rows[0],
                role: "caregiver"
            }
        });
    } catch (error) {
        console.error("Caregiver profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load caregiver profile."
        });
    }
});

// ==========================================
// 6. ASSIGN PATIENT TO CAREGIVER
// ==========================================

router.post("/assignments", verifyAdmin, async (req, res) => {
    try {
        const { caregiverId, patientId } = req.body;
        const adminId = req.admin.id || req.admin.adminId;

        if (
            !Number.isInteger(Number(caregiverId)) ||
            !Number.isInteger(Number(patientId)) ||
            Number(caregiverId) <= 0 ||
            Number(patientId) <= 0 ||
            !adminId
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid caregiverId and patientId are required."
            });
        }

        const [caregivers] = await db.execute(
            `SELECT id FROM caregivers
             WHERE id = ? AND is_active = 1`,
            [caregiverId]
        );

        if (caregivers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active caregiver not found."
            });
        }

        const [patients] = await db.execute(
            `SELECT id FROM patients
             WHERE id = ? AND is_active = 1`,
            [patientId]
        );

        if (patients.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active patient not found."
            });
        }

        const [existing] = await db.execute(
            `SELECT id, is_active
             FROM caregiver_assignments
             WHERE caregiver_id = ? AND patient_id = ?`,
            [caregiverId, patientId]
        );

        if (existing.length > 0) {
            if (Number(existing[0].is_active) === 1) {
                return res.status(409).json({
                    success: false,
                    message: "Patient is already assigned to this caregiver."
                });
            }

            await db.execute(
                `UPDATE caregiver_assignments
                 SET is_active = 1, assigned_by = ?,
                     assigned_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [adminId, existing[0].id]
            );

            return res.json({
                success: true,
                message: "Caregiver assignment reactivated.",
                assignmentId: existing[0].id
            });
        }

        const [result] = await db.execute(
            `INSERT INTO caregiver_assignments
                (caregiver_id, patient_id, assigned_by, is_active)
             VALUES (?, ?, ?, 1)`,
            [caregiverId, patientId, adminId]
        );

        return res.status(201).json({
            success: true,
            message: "Patient assigned to caregiver successfully.",
            assignmentId: result.insertId
        });
    } catch (error) {
        console.error("Caregiver assignment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to assign patient."
        });
    }
});

// ==========================================
// 7. VIEW ALL CAREGIVER ASSIGNMENTS
// ==========================================

router.get("/assignments", verifyAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT
                ca.id,
                ca.caregiver_id AS caregiverId,
                ca.patient_id AS patientId,
                ca.assigned_by AS assignedBy,
                ca.is_active AS isActive,
                ca.assigned_at AS assignedAt,
                c.full_name AS caregiverName,
                c.username AS caregiverUsername,
                p.patient_code AS patientCode,
                p.full_name AS patientName,
                p.device_id AS deviceId
             FROM caregiver_assignments ca
             JOIN caregivers c ON c.id = ca.caregiver_id
             JOIN patients p ON p.id = ca.patient_id
             ORDER BY ca.assigned_at DESC, ca.id DESC`
        );

        return res.json({
            success: true,
            total: rows.length,
            assignments: rows
        });
    } catch (error) {
        console.error("View caregiver assignments error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load assignments."
        });
    }
});

// ==========================================
// 8. DEACTIVATE ASSIGNMENT
// ==========================================

router.delete("/assignments/:id", verifyAdmin, async (req, res) => {
    try {
        const [result] = await db.execute(
            `UPDATE caregiver_assignments
             SET is_active = 0
             WHERE id = ? AND is_active = 1`,
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Active assignment not found."
            });
        }

        return res.json({
            success: true,
            message: "Caregiver assignment deactivated."
        });
    } catch (error) {
        console.error("Deactivate assignment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to deactivate assignment."
        });
    }
});

// ==========================================
// 9. VIEW OWN ASSIGNED PATIENTS
// ==========================================

router.get("/my-patients", verifyCaregiver, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT
                p.id,
                p.patient_code AS patientCode,
                p.full_name AS fullName,
                p.national_id AS nationalId,
                p.telephone,
                p.email,
                p.device_id AS deviceId,
                p.attending_doctor AS attendingDoctor,
                p.age,
                p.gender,
                p.is_active AS isActive,
                p.created_at AS createdAt,
                ca.id AS assignmentId,
                ca.assigned_at AS assignedAt
             FROM caregiver_assignments ca
             JOIN patients p ON p.id = ca.patient_id
             WHERE ca.caregiver_id = ?
               AND ca.is_active = 1
               AND p.is_active = 1
             ORDER BY p.id DESC`,
            [req.caregiver.id]
        );

        return res.json({
            success: true,
            total: rows.length,
            patients: rows
        });
    } catch (error) {
        console.error("Assigned patients error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load assigned patients."
        });
    }
});

// ==========================================
// 10. VIEW ALL ACTIVE REGISTERED PATIENTS
// ==========================================

router.get("/all-patients", verifyCaregiver, async (req, res) => {
    try {
        const [rows] = await db.execute(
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
            total: rows.length,
            patients: rows
        });
    } catch (error) {
        console.error("All patients error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load registered patients."
        });
    }
});

// ==========================================
// 11. GET LATEST SENSOR READINGS
// GET /api/caregivers/sensor-readings
// ==========================================

router.get("/sensor-readings", verifyCaregiver, async (req, res) => {
    try {
        const [readings] = await db.execute(
            `SELECT
                sr.id,
                sr.patient_id AS patientId,
                p.patient_code AS patientCode,
                p.full_name AS patientName,
                sr.device_id AS deviceId,
                sr.heart_rate AS heartRate,
                sr.spo2 AS spo2,
                sr.temperature AS temperature,
                sr.eda AS eda,
                sr.pain_level AS painLevel,
                sr.pain_category AS painCategory,
                sr.created_at AS createdAt
             FROM sensor_readings sr
             INNER JOIN patients p
                ON p.id = sr.patient_id
             INNER JOIN (
                SELECT patient_id, MAX(id) AS latest_id
                FROM sensor_readings
                GROUP BY patient_id
             ) latest
                ON latest.latest_id = sr.id
             WHERE p.is_active = 1
             ORDER BY sr.created_at DESC`
        );

        return res.json({
            success: true,
            total: readings.length,
            readings
        });

    } catch (error) {
        console.error("Caregiver sensor readings error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load sensor readings."
        });
    }
});

module.exports = router;