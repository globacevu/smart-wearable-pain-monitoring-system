
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:5000";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

async function testMyPatients() {
    try {
        console.log("\n========== CAREGIVER LOGIN ==========");

        const username = await ask("Caregiver username: ");
        const password = await ask("Caregiver password: ");

        const loginResponse = await axios.post(
            `${API_URL}/api/caregivers/login`,
            {
                username: username.trim(),
                password
            }
        );

        const token = loginResponse.data.token;

        console.log("\nCaregiver login successful!");
        console.log("Caregiver:", loginResponse.data.caregiver.fullName);

        console.log("\n========== RETRIEVE ASSIGNED PATIENTS ==========");

        const response = await axios.get(
            `${API_URL}/api/caregivers/my-patients`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        console.log("Success:", response.data.success);
        console.log("Total assigned patients:", response.data.total);

        console.table(
            response.data.patients.map(patient => ({
                ID: patient.id,
                Name: patient.full_name,
                PatientCode: patient.patient_code,
                Device: patient.device_id
            }))
        );

        console.log("\nCAREGIVER PATIENT RETRIEVAL SUCCESSFUL!");

    } catch (error) {
        console.log("\nTEST FAILED:");
        console.log(error.response?.data?.message || error.message);

        if (error.response?.status) {
            console.log("HTTP Status:", error.response.status);
        }
    } finally {
        rl.close();
    }
}

testMyPatients();
