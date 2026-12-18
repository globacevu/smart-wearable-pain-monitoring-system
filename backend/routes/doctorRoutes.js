
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const db = require("../config/database");
const router = express.Router();

const role = "doctor";
const staffTable = "doctors";
const assignmentTable = "doctor_assignments";
const staffColumn = "doctor_id";

// ==========================================
// AUTHENTICATION
// ==========================================

function verifyRole(requiredRole) {
    return (req, res, next) => {
        const header = req.headers.authorization;

        if (!header || !header.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Login required."
            });
        }

        try {
            const decoded = jwt.verify(
                header.split(" ")[1],
                process.env.JWT_SECRET
            );

            if (decoded.role !== requiredRole) {
                return res.status(403).json({
                    success: false,
                    message: "Access denied."
                });
            }

            if (requiredRole === "admin") req.admin = decoded;
            else req.staff = decoded;

            next();
        } catch {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token. Please log in again."
            });
        }
    };
}

const verifyAdmin = verifyRole("admin");
const verifyStaff = verifyRole(role);

// ==========================================
// CHECK ACTIVE DOCTOR
// ==========================================

async function checkActiveStaff(req, res) {
    const [rows] = await db.execute(
        `SELECT id FROM ${staffTable}
         WHERE id = ? AND is_active = 1`,
        [req.staff.id]
    );

    if (!rows.length) {
        res.status(403).json({
            success: false,
            message: "Account is inactive or unavailable."
        });
        return false;
    }

    return true;
}

// ==========================================
// REGISTER DOCTOR
// ==========================================

router.post("/register", verifyAdmin, async (req, res) => {
    try {
        const {
            fullName,
            username,
            telephone,
            email,
            password,
            specialization
        } = req.body;

        if (
            !fullName ||
            !username ||
            !telephone ||
            !password ||
            String(password).length < 8
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide name, username, telephone and a password of at least 8 characters."
            });
        }

        const [existing] = await db.execute(
            `SELECT id FROM ${staffTable} WHERE username = ?`,
            [String(username).trim()]
        );

        if (existing.length) {
            return res.status(409).json({
                success: false,
                message: "Username already exists."
            });
        }

        const hash = await bcrypt.hash(password, 12);

        const [result] = await db.execute(
            `INSERT INTO ${staffTable}
             (full_name, username, telephone, email,
              password_hash, specialization)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                String(fullName).trim(),
                String(username).trim(),
                String(telephone).trim(),
                email || null,
                hash,
                specialization || null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Doctor registered successfully!",
            doctor: {
                id: result.insertId,
                fullName,
                username,
                telephone,
                email: email || null,
                specialization: specialization || null
            }
        });
    } catch (error) {
        console.error("Doctor registration:", error);

        return res.status(500).json({
            success: false,
            message: "Registration failed."
        });
    }
});

// ==========================================
// DOCTOR LOGIN
// ==========================================

router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: "Username and password required."
            });
        }

        const [rows] = await db.execute(
            `SELECT * FROM ${staffTable}
             WHERE username = ? LIMIT 1`,
            [String(username).trim()]
        );

        const staff = rows[0];

        if (
            !staff ||
            !staff.is_active ||
            !(await bcrypt.compare(password, staff.password_hash))
        ) {
            return res.status(401).json({
                success: false,
                message: "Incorrect username or password."
            });
        }

        const token = jwt.sign(
            {
                id: staff.id,
                username: staff.username,
                role
            },
            process.env.JWT_SECRET,
            { expiresIn: "8h" }
        );

        return res.json({
            success: true,
            token,
            doctor: {
                id: staff.id,
                fullName: staff.full_name,
                username: staff.username,
                telephone: staff.telephone,
                email: staff.email,
                specialization: staff.specialization,
                role
            }
        });
    } catch (error) {
        console.error("Doctor login:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
});

// ==========================================
// DOCTOR PROFILE
// ==========================================

router.get("/me", verifyStaff, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT id, full_name, username, telephone,
                    email, specialization, is_active
             FROM ${staffTable}
             WHERE id = ? AND is_active = 1`,
            [req.staff.id]
        );

        if (!rows.length) {
            return res.status(403).json({
                success: false,
                message: "Account inactive."
            });
        }

        return res.json({
            success: true,
            doctor: rows[0]
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false
        });
    }
});

// ==========================================
// ASSIGN PATIENT
// ==========================================

router.post("/assignments", verifyAdmin, async (req, res) => {
    try {
        const staffId = Number(req.body.doctorId);
        const patientId = Number(req.body.patientId);

        if (
            !Number.isInteger(staffId) ||
            staffId < 1 ||
            !Number.isInteger(patientId) ||
            patientId < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid doctorId and patientId required."
            });
        }

        const [staff] = await db.execute(
            `SELECT id, full_name FROM ${staffTable}
             WHERE id = ? AND is_active = 1`,
            [staffId]
        );

        const [patients] = await db.execute(
            `SELECT id, full_name, patient_code FROM patients
             WHERE id = ? AND is_active = 1`,
            [patientId]
        );

        if (!staff.length || !patients.length) {
            return res.status(404).json({
                success: false,
                message: "Active doctor or patient not found."
            });
        }

        const [existing] = await db.execute(
            `SELECT id, is_active FROM ${assignmentTable}
             WHERE ${staffColumn} = ? AND patient_id = ?`,
            [staffId, patientId]
        );

        if (existing.length && existing[0].is_active) {
            return res.status(409).json({
                success: false,
                message: "Assignment already exists."
            });
        }

        let id;

        if (existing.length) {
            id = existing[0].id;

            await db.execute(
                `UPDATE ${assignmentTable}
                 SET is_active = 1, assigned_by = ?,
                     assigned_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [req.admin.id, id]
            );
        } else {
            const [result] = await db.execute(
                `INSERT INTO ${assignmentTable}
                 (${staffColumn}, patient_id, assigned_by, is_active)
                 VALUES (?, ?, ?, 1)`,
                [staffId, patientId, req.admin.id]
            );

            id = result.insertId;
        }

        return res.status(201).json({
            success: true,
            assignment: {
                id,
                doctorId: staffId,
                patientId,
                doctorName: staff[0].full_name,
                patientName: patients[0].full_name,
                patientCode: patients[0].patient_code
            }
        });
    } catch (error) {
        console.error("Assignment:", error);

        return res.status(500).json({
            success: false
        });
    }
});

// ==========================================
// VIEW ASSIGNMENTS
// ==========================================

router.get("/assignments", verifyAdmin, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT a.id AS assignment_id,
                    a.doctor_id,
                    s.full_name AS doctor_name,
                    s.specialization,
                    a.patient_id,
                    p.patient_code,
                    p.full_name AS patient_name,
                    p.device_id,
                    a.assigned_by,
                    a.is_active,
                    a.assigned_at
             FROM ${assignmentTable} a
             JOIN ${staffTable} s ON s.id = a.${staffColumn}
             JOIN patients p ON p.id = a.patient_id
             ORDER BY a.assigned_at DESC`
        );

        return res.json({
            success: true,
            total: rows.length,
            assignments: rows
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false
        });
    }
});

// ==========================================
// DEACTIVATE ASSIGNMENT
// ==========================================

router.delete("/assignments/:id", verifyAdmin, async (req, res) => {
    try {
        const [result] = await db.execute(
            `UPDATE ${assignmentTable}
             SET is_active = 0
             WHERE id = ? AND is_active = 1`,
            [req.params.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Active assignment not found."
            });
        }

        return res.json({
            success: true
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false
        });
    }
});

// ==========================================
// PATIENT FIELDS
// ==========================================

const patientFields = `
    p.id, p.patient_code, p.full_name, p.national_id,
    p.telephone, p.email, p.device_id, p.attending_doctor,
    p.age, p.gender, p.is_active, p.created_at
`;

// ==========================================
// ASSIGNED PATIENTS
// ==========================================

router.get("/my-patients", verifyStaff, async (req, res) => {
    try {
        if (!(await checkActiveStaff(req, res))) return;

        const [patients] = await db.execute(
            `SELECT ${patientFields},
                    a.id AS assignment_id,
                    a.assigned_at
             FROM ${assignmentTable} a
             JOIN patients p ON p.id = a.patient_id
             WHERE a.${staffColumn} = ?
               AND a.is_active = 1
               AND p.is_active = 1
             ORDER BY a.assigned_at DESC`,
            [req.staff.id]
        );

        return res.json({
            success: true,
            patients
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false
        });
    }
});

// ==========================================
// ALL ACTIVE REGISTERED PATIENTS
// ==========================================

router.get("/all-patients", verifyStaff, async (req, res) => {
    try {
        if (!(await checkActiveStaff(req, res))) return;

        const [patients] = await db.execute(
            `SELECT ${patientFields}
             FROM patients p
             WHERE p.is_active = 1
             ORDER BY p.created_at DESC`
        );

        return res.json({
            success: true,
            total: patients.length,
            patients
        });
    } catch (error) {
        console.error("Patient list:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load registered patients."
        });
    }
});

// ==========================================
// NEW: GET LATEST SENSOR READINGS
// GET /api/doctors/sensor-readings
// ==========================================

router.get("/sensor-readings", verifyStaff, async (req, res) => {
    try {
        if (!(await checkActiveStaff(req, res))) return;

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
        console.error("Doctor sensor readings error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load sensor readings."
        });
    }
});

module.exports = router;
