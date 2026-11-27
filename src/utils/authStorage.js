const TOKEN_KEYS = ["token", "access_token", "userToken"];

export function normalizeUserRole(roleValue) {
  let value = "";

  if (Array.isArray(roleValue)) {
    value = roleValue[0] || "";
  } else if (roleValue && typeof roleValue === "object") {
    value = roleValue.name || roleValue.slug || roleValue.value || "";
  } else {
    value = String(roleValue || "");
  }

  value = value.toLowerCase().trim();
  if (value === "admin" || value === "super_admin" || value === "super-admin") {
    return "admin";
  }
  if (
    value === "manager" ||
    value === "man" ||
    value === "owner" ||
    value === "hotel_manager"
  ) {
    return "manager";
  }

  return "user";
}

export function getStoredRole() {
  try {
    return normalizeUserRole(localStorage.getItem("userRole"));
  } catch {
    return "user";
  }
}

export function getAuthToken() {
  try {
    for (const key of TOKEN_KEYS) {
      const value = localStorage.getItem(key);
      if (value) return value.replace(/^Bearer\s+/i, "");
    }
  } catch {
    return null;
  }

  return null;
}

export function getStoredUsername() {
  try {
    return localStorage.getItem("username") || "";
  } catch {
    return "";
  }
}

export function clearAuthStorage() {
  try {
    TOKEN_KEYS.forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem("username");
    localStorage.removeItem("userRole");
    localStorage.removeItem("currentOwnerId");
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

export function clearBookingStorage() {
  try {
    sessionStorage.removeItem("booking_form_data");
    sessionStorage.removeItem("booking_passed_data");
    sessionStorage.removeItem("booking_rooms_data");
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

export function readSessionJson(key, fallback = null) {
  try {
    const value = sessionStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    sessionStorage.removeItem(key);
    return fallback;
  }
}

export function writeSessionJson(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable or full in restricted browser contexts.
  }
}
