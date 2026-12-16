/** Every successful API response: { data }. */
export interface ApiSuccess<T> {
  data: T;
}

/** Paginated list responses add meta. */
export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Every error response (see apps/api error-handler). */
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export const isApiError = (body: unknown): body is ApiError =>
  typeof body === 'object' && body !== null && 'error' in body;

export const paginationMeta = (page: number, pageSize: number, total: number): PaginationMeta => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});
