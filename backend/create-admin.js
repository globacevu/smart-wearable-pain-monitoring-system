
require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("./config/database");

async function createAdmin() {
    try {
        // Administrator login credentials
        const username = "admin";
        const password = "Admin22051";

        // Hash password before saving it to MySQL
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create administrator or update existing password
        await db.execute(
            `INSERT INTO admin_users (username, password_hash)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
            [username, hashedPassword]
        );

        console.log("Admin account created successfully!");
        console.log("Username:", username);
        console.log("Password:", password);

    } catch (error) {
        console.error("Admin creation failed:", error.message);
    } finally {
        await db.end();
    }
}

createAdmin();
