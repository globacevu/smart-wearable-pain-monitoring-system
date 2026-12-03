
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:5000/api";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function testDashboard() {
    try {
        console.log("\n===== ADMIN LOGIN =====");

        const username = await new Promise(resolve => {
            rl.question("Administrator username: ", resolve);
        });

        const password = await new Promise(resolve => {
            rl.question("Administrator password: ", resolve);
        });

        const loginResponse = await axios.post(
            `${API_URL}/auth/login`,
            { username, password }
        );

        const token = loginResponse.data.token;

        console.log("\nAdministrator login successful!");

        console.log("\n===== DASHBOARD DATA =====");

        const dashboardResponse = await axios.get(
            `${API_URL}/admin/dashboard`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = dashboardResponse.data;

        console.log("\nDashboard API response:");
        console.log(JSON.stringify(data, null, 2));

        console.log("\n===== DASHBOARD STATISTICS =====");
        console.log(data.statistics);

        console.log("\nDashboard test completed successfully!");

    } catch (error) {
        console.log("\nDASHBOARD TEST FAILED!");

        console.log(
            "Message:",
            error.response?.data?.message || error.message
        );

        console.log(
            "HTTP Status:",
            error.response?.status || "No response"
        );

    } finally {
        rl.close();
    }
}

testDashboard();
