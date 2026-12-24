/**
 * Các mã trạng thái HTTP sử dụng trong hệ thống
 */
export const HTTP_STATUS = Object.freeze({
  // Success
  OK: 200,
  CREATED: 201,

  // Client Error
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNPROCESSABLE_ENTITY: 422,

  // Server Error
  INTERNAL_SERVER_ERROR: 500,
});