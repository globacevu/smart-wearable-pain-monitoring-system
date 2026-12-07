
/*
  SMART WEARABLE PAIN MONITORING SYSTEM
  Mathematical Pain Estimation Algorithm

  Sensors:
  1. MAX30102 - Heart rate (BPM)
  2. GSR      - Skin conductance / sensor reading
  3. DS18B20  - Skin temperature (°C)

  Output:
  Estimated pain level: 0 to 10

  IMPORTANT:
  - Establish a separate baseline for each patient.
  - GSR must be calibrated for your particular sensor.
  - This is an experimental estimation algorithm, not a
    medically validated pain measurement.
*/

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function validateNumber(value, name) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error(`${name} must be a valid number.`);
  }

  return number;
}

// Convert a change in heart rate into a score from 0 to 10.
function calculateHeartRateScore(currentHR, baselineHR) {
  const difference = currentHR - baselineHR;

  // An increase of 40 BPM or more receives the maximum score.
  return clamp((difference / 40) * 10, 0, 10);
}

// Convert a change in GSR into a score from 0 to 10.
function calculateGSRScore(currentGSR, baselineGSR, direction) {
  if (baselineGSR <= 0) {
    throw new Error("Baseline GSR must be greater than zero.");
  }

  let percentageChange;

  if (direction === "higher") {
    percentageChange =
      ((currentGSR - baselineGSR) / baselineGSR) * 100;
  } else if (direction === "lower") {
    percentageChange =
      ((baselineGSR - currentGSR) / baselineGSR) * 100;
  } else {
    throw new Error('GSR direction must be "higher" or "lower".');
  }

  // A 100% increase in the configured direction receives 10.
  return clamp(percentageChange / 10, 0, 10);
}

// Temperature is given a low weight because skin temperature
// is affected by the environment and is not a reliable pain marker.
function calculateTemperatureScore(currentTemp, baselineTemp) {
  const difference = Math.abs(currentTemp - baselineTemp);

  // A difference of 2°C receives the maximum score.
  return clamp((difference / 2) * 10, 0, 10);
}

/*
  MAIN FUNCTION

  readings:
  {
    heartRate: 90,
    gsr: 500,
    temperature: 35.5
  }

  baseline:
  {
    heartRate: 75,
    gsr: 400,
    temperature: 35.8
  }

  options:
  {
    gsrDirection: "higher"
  }
*/

function estimatePainLevel(readings, baseline, options = {}) {
  if (!readings || !baseline) {
    throw new Error("Sensor readings and patient baseline are required.");
  }

  const heartRate = validateNumber(readings.heartRate, "Heart rate");
  const gsr = validateNumber(readings.gsr, "GSR");
  const temperature = validateNumber(readings.temperature, "Temperature");

  const baselineHR = validateNumber(baseline.heartRate, "Baseline heart rate");
  const baselineGSR = validateNumber(baseline.gsr, "Baseline GSR");
  const baselineTemp = validateNumber(baseline.temperature, "Baseline temperature");

  if (heartRate <= 0 || heartRate > 250) {
    throw new Error("Heart rate must be between 1 and 250 BPM.");
  }

  if (gsr <= 0 || baselineGSR <= 0) {
    throw new Error("GSR readings must be greater than zero.");
  }

  if (temperature < 20 || temperature > 45) {
    throw new Error("Temperature must be between 20°C and 45°C.");
  }

  if (baselineHR <= 0 || baselineHR > 250) {
    throw new Error("Baseline heart rate is invalid.");
  }

  if (baselineTemp < 20 || baselineTemp > 45) {
    throw new Error("Baseline temperature is invalid.");
  }

  const gsrDirection = options.gsrDirection || "higher";

  // Calculate each sensor's contribution.
  const heartRateScore =
    calculateHeartRateScore(heartRate, baselineHR);

  const gsrScore =
    calculateGSRScore(gsr, baselineGSR, gsrDirection);

  const temperatureScore =
    calculateTemperatureScore(temperature, baselineTemp);

  /*
    Initial experimental weights:
    Heart rate  = 45%
    GSR         = 45%
    Temperature = 10%

    These weights must be tested and adjusted using
    patient-reported pain scores.
  */

  const weightedPainScore =
    (heartRateScore * 0.45) +
    (gsrScore * 0.45) +
    (temperatureScore * 0.10);

  // Round the estimated score to the nearest whole number.
  const painLevel = clamp(Math.round(weightedPainScore), 0, 10);

  let painCategory;

  if (painLevel === 0) {
    painCategory = "No estimated pain response";
  } else if (painLevel <= 3) {
    painCategory = "Low estimated pain response";
  } else if (painLevel <= 6) {
    painCategory = "Moderate estimated pain response";
  } else {
    painCategory = "High estimated pain response";
  }

  return {
    painLevel,
    painCategory,

    sensorScores: {
      heartRateScore: Number(heartRateScore.toFixed(2)),
      gsrScore: Number(gsrScore.toFixed(2)),
      temperatureScore: Number(temperatureScore.toFixed(2))
    },

    sensorReadings: {
      heartRate,
      gsr,
      temperature
    },

    baseline,

    weights: {
      heartRate: 0.45,
      gsr: 0.45,
      temperature: 0.10
    },

    message:
      "Experimental pain estimate. This is not a medical diagnosis."
  };
}

// Make the function available to other backend files.
module.exports = {
  estimatePainLevel
};