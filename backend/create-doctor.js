
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:5000";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function createDoctor() {
    try {
        console.log("\n=== CREATE FIRST DOCTOR ACCOUNT ===\n");

        // Step 1: Administrator login
        const adminUsername = await ask("Admin username: ");
        const adminPassword = await ask("Admin password: ");

        const loginResponse = await axios.post(
            `${API_URL}/api/auth/login`,
            {
                username: adminUsername.trim(),
                password: adminPassword
            }
        );

        const token = loginResponse.data.token;

        if (!loginResponse.data.success || !token) {
            throw new Error("Administrator login failed.");
        }

        console.log("\nAdministrator authenticated successfully!");

        // Step 2: Register doctor
        const doctor = {
            fullName: "Test Doctor",
            username: "doctor01",
            telephone: "+250780000001",
            email: "doctor@example.com",
            password: "Doctor@123",
            specialization: "General Medicine"
        };

        const response = await axios.post(
            `${API_URL}/api/doctors/register`,
            doctor,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        console.log("\nDOCTOR REGISTRATION RESULT:");
        console.log(JSON.stringify(response.data, null, 2));

        console.log("\nDoctor account created successfully!");

        console.log("\nDoctor login credentials:");
        console.log("Username: doctor01");
        console.log("Password: Doctor@123");

    } catch (error) {
        console.log("\nREGISTRATION FAILED:");
        console.log(
            error.response?.data?.message || error.message
        );
    } finally {
        rl.close();
    }
}

createDoctor();
