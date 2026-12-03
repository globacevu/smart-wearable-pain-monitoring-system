
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:5000";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise((resolve) => {
        rl.question(question, resolve);
    });
}

async function testAssignment() {
    try {
        console.log("\n========== ADMINISTRATOR LOGIN ==========");

        const adminUsername = await ask("Administrator username: ");
        const adminPassword = await ask("Administrator password: ");

        const adminResponse = await axios.post(
            `${API_URL}/api/auth/login`,
            {
                username: adminUsername.trim(),
                password: adminPassword
            }
        );

        const adminToken = adminResponse.data.token;

        console.log("\nAdministrator login successful!");

        console.log("\n========== PATIENT ASSIGNMENT ==========");

        const assignmentResponse = await axios.post(
            `${API_URL}/api/caregivers/assignments`,
            {
                caregiverId: 1,
                patientId: 5
            },
            {
                headers: {
                    Authorization: `Bearer ${adminToken}`
                }
            }
        );

        console.log(assignmentResponse.data.message);

        console.log("\n========== CAREGIVER LOGIN ==========");

        const caregiverUsername = await ask("Caregiver username: ");
        const caregiverPassword = await ask("Caregiver password: ");

        const caregiverResponse = await axios.post(
            `${API_URL}/api/caregivers/login`,
            {
                username: caregiverUsername.trim(),
                password: caregiverPassword
            }
        );

        const caregiverToken = caregiverResponse.data.token;

        console.log("\nCaregiver login successful!");

        console.log("\n========== ASSIGNED PATIENTS ==========");

        const patientsResponse = await axios.get(
            `${API_URL}/api/caregivers/my-patients`,
            {
                headers: {
                    Authorization: `Bearer ${caregiverToken}`
                }
            }
        );

        console.log("Total assigned patients:", patientsResponse.data.total);

        console.table(
            patientsResponse.data.patients.map(patient => ({
                ID: patient.id,
                Name: patient.full_name,
                PatientCode: patient.patient_code,
                Device: patient.device_id
            }))
        );

        console.log("\nALL TESTS COMPLETED SUCCESSFULLY!");

    } catch (error) {
        console.log("\nTEST FAILED:");

        console.log(
            error.response?.data?.message || error.message
        );

        if (error.response?.status) {
            console.log("HTTP Status:", error.response.status);
        }

    } finally {
        rl.close();
    }
}

testAssignment();
