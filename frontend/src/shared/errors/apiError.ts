export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL"
  | "INVALID_CREDENTIALS";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: ApiErrorCode
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function parseApiError(err: unknown): string {
  if (err && typeof err === "object" && "response" in err) {
    const res = (err as { response?: { data?: { error?: string } } }).response;
    return res?.data?.error ?? "Request failed";
  }
  if (err instanceof Error) return err.message;
  return "Unknown error";
}
