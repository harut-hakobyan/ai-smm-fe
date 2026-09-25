import axios from "axios";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: "application/json",
  },
});

export async function ensureCsrfCookie(): Promise<void> {
  await api.get("/sanctum/csrf-cookie");
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const errors = error.response?.data?.errors as
      | Record<string, string[]>
      | undefined;

    if (errors) {
      const first = Object.values(errors).flat()[0];
      if (first) return first;
    }

    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;

    const status = error.response?.status;
    const raw = error.response?.data;
    if (typeof raw === "string" && raw.trim()) {
      const compact = raw.replace(/\s+/g, " ").trim().slice(0, 240);
      return status ? `HTTP ${status}: ${compact}` : compact;
    }

    if (status) {
      return `Request failed with HTTP ${status}.`;
    }

    if (error.code === "ERR_NETWORK") {
      return "Network error: the API could not be reached.";
    }

    if (typeof error.message === "string" && error.message.trim()) {
      return error.message;
    }
  }

  return "Unexpected application error.";
}
