
const http = require("http");

function sendRequest(path, method, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : "";

        const options = {
            hostname: "localhost",
            port: 5000,
            path,
            method,
            headers: {
                "Content-Type": "application/json"
            }
        };

        if (data) {
            options.headers["Content-Length"] = Buffer.byteLength(data);
        }

        if (token) {
            options.headers["Authorization"] = `Bearer ${token}`;
        }

        const request = http.request(options, response => {
            let result = "";

            response.on("data", chunk => {
                result += chunk;
            });

            response.on("end", () => {
                try {
                    resolve({
                        status: response.statusCode,
                        data: JSON.parse(result)
                    });
                } catch {
                    resolve({
                        status: response.statusCode,
                        data: result
                    });
                }
            });
        });

        request.on("error", reject);

        if (data) request.write(data);
        request.end();
    });
}

async function testCaregiver() {
    try {
        // First: caregiver login
        const login = await sendRequest(
            "/api/caregivers/login",
            "POST",
            {
                username: "caregiver01",
                password: "Caregiver@123"
            }
        );

        console.log("LOGIN STATUS:", login.status);
        console.log("LOGIN MESSAGE:", login.data.message);

        if (!login.data.success || !login.data.token) {
            console.log("Login failed. Check your credentials.");
            return;
        }

        // Second: retrieve caregiver profile
        const profile = await sendRequest(
            "/api/caregivers/me",
            "GET",
            null,
            login.data.token
        );

        console.log("\nPROFILE STATUS:", profile.status);
        console.log("PROFILE RESPONSE:");
        console.log(JSON.stringify(profile.data, null, 2));

        if (profile.data.success) {
            console.log("\nCAREGIVER PROFILE TEST SUCCESSFUL!");
        }
    } catch (error) {
        console.log("ERROR:", error.message);
    }
}

testCaregiver();
