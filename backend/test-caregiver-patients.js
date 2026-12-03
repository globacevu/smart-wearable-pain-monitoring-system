
const http = require("http");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question("Paste your caregiver login token: ", (token) => {

    const options = {
        hostname: "localhost",
        port: 5000,
        path: "/api/caregivers/my-patients",
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token.trim()}`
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

    request.end();
});
