
const db = require("./config/database");

async function testDatabase() {
    try {
        const connection = await db.getConnection();

        console.log("SUCCESS: MySQL database connected!");

        const [rows] = await connection.query(
            "SELECT DATABASE() AS databaseName"
        );

        console.log("Connected database:", rows[0].databaseName);

        connection.release();
        await db.end();

    } catch (error) {
        console.error("DATABASE CONNECTION FAILED:");
        console.error(error.message);
        process.exit(1);
    }
}

testDatabase();
