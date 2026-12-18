
require("dotenv").config();

async function testSensorUpload() {
  try {
    if (!process.env.DEVICE_API_KEY) {
      console.log("ERROR: DEVICE_API_KEY is missing from .env");
      return;
    }

    const testReading = {
      patient_id: 11,
      device_id: "WD001",
      heart_rate: 75,
      temperature: 36.5,
      eda: 1200,
      pain_level: 2,
      pain_category: "NORMAL"
    };

    console.log("Sending test sensor reading...");

    const response = await fetch(
      "http://localhost:5000/api/sensor-readings",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-key": process.env.DEVICE_API_KEY
        },
        body: JSON.stringify(testReading)
      }
    );

    const result = await response.json();

    console.log("HTTP STATUS:", response.status);
    console.log("BACKEND RESPONSE:", result);

    if (response.status === 201) {
      console.log("SUCCESS: Test reading saved successfully!");
    } else {
      console.log("FAILED: The backend rejected the test reading.");
    }

  } catch (error) {
    console.log("CONNECTION ERROR:", error.message);
  }
}

testSensorUpload();
