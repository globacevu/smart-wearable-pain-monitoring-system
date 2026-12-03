
const axios = require("axios");
const readline = require("readline");

const API_URL = "http://localhost:5000";

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function testAdminLogin() {
    try {
        rl.question("Enter administrator username: ", (username) => {
            rl.question("Enter administrator password: ", async (password) => {
                try {
                    const response = await axios.post(
                        `${API_URL}/api/auth/login`,
                        {
                            username: username.trim(),
                            password
                        }
                    );

                    console.log("\nLogin response:");
                    console.log("Success:", response.data.success);
                    console.log("Message:", response.data.message);

                    if (response.data.success && response.data.token) {
                        console.log("\nAdministrator login successful!");
                        console.log("A fresh administrator token was received.");
                        console.log("Token was not displayed for security.");
                    }

                } catch (error) {
                    console.log("\nLogin failed:");
                    console.log(
                        error.response?.data?.message ||
                        error.message
                    );
                } finally {
                    rl.close();
                }
            });
        });

    } catch (error) {
        console.error("Test error:", error.message);
        rl.close();
    }
}

testAdminLogin();
