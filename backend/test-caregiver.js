
const http = require("http");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question("Paste your administrator token: ", (token) => {

    const caregiver = {
        fullName: "Test Caregiver",
        username: "caregiver01",
        telephone: "+250780000000",
        email: "caregiver@example.com",
        password: "Caregiver@123"
    };

    const data = JSON.stringify(caregiver);

    const options = {
        hostname: "localhost",
        port: 5000,
        path: "/api/caregivers/register",
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token.trim()}`,
            "Content-Length": Buffer.byteLength(data)
        }
    };

    const request = http.request(options, (response) => {
        let result = "";

        response.on("data", chunk => {
            result += chunk;
        });

        response.on("end", () => {
            console.log("\nHTTP Status:", response.statusCode);

            try {
                console.log(JSON.stringify(JSON.parse(result), null, 2));
            } catch {
                console.log(result);
            }

            rl.close();
        });
    });

    request.on("error", error => {
        console.log("Error:", error.message);
        rl.close();
    });

    request.write(data);
    request.end();
});
