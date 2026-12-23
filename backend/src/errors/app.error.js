import { HTTP_STATUS } from "../constants/http-status.constant.js";

/**
 * Class xử lý lỗi nghiệp vụ của hệ thống
 */
export class AppError extends Error {
  constructor(
    message,
    statusCode = HTTP_STATUS.BAD_REQUEST,
    errors = null
  ) {
    super(message);

    if (
      !Number.isInteger(statusCode) ||
      statusCode < 400 ||
      statusCode > 599
    ) {
      throw new RangeError(
        "Mã lỗi HTTP phải là số nguyên từ 400 đến 599"
      );
    }

    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}