/**
 * Trả về phản hồi thành công
 */
import { HTTP_STATUS } from "../constants/http-status.constant.js";
export function sendSuccess(res, {
  statusCode = HTTP_STATUS.OK,
  message = "Thành công",
  data = null,
  pagination = null,
} = {}) {
  const body = {
    success: true,
    message,
    data,
  };

  if (pagination !== null) {
    body.pagination = pagination;
  }

  return res.status(statusCode).json(body);
}

/**
 * Trả về phản hồi thất bại
 */
export function sendError(res, {
  statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
  message = "Đã xảy ra lỗi hệ thống",
  errors = null,
} = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}