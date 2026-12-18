const configuredApiUrl = import.meta.env.VITE_API_URL;

export const BACKEND_ORIGIN = configuredApiUrl
  ? configuredApiUrl.replace(/\/api\/?$/, "")
  : ["5173", "5174"].includes(window.location.port)
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : window.location.origin;

export const API_URL = configuredApiUrl?.endsWith("/api")
  ? configuredApiUrl
  : `${BACKEND_ORIGIN}/api`;

export const SOCKET_URL = BACKEND_ORIGIN;
