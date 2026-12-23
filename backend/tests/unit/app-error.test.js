import { test } from "node:test";
import assert from "node:assert/strict";

import { AppError } from "../../src/errors/app.error.js";
import { HTTP_STATUS } from "../../src/constants/http-status.constant.js";

test("AppError mặc định dùng mã 400", () => {
  const error = new AppError("Yêu cầu không hợp lệ");

  assert.ok(error instanceof Error);
  assert.equal(error.statusCode, 400);
  assert.equal(error.errors, null);
});

test("Trùng lịch trả về lỗi 409", () => {
  const message = "Nhân viên đã có lịch trong khung giờ này";

  assert.throws(
    () => {
      throw new AppError(message, HTTP_STATUS.CONFLICT);
    },
    {
      name: "AppError",
      message,
      statusCode: 409,
    }
  );
});

test("Lỗi 422 giữ lại chi tiết từng trường", () => {
  const details = [
    {
      field: "weight",
      message: "Cân nặng phải lớn hơn 0",
    },
  ];

  const error = new AppError(
    "Dữ liệu không hợp lệ",
    HTTP_STATUS.UNPROCESSABLE_ENTITY,
    details
  );

  assert.equal(error.statusCode, 422);
  assert.deepEqual(error.errors, details);
});

test("Từ chối mã HTTP không hợp lệ", () => {
  for (const code of [200, 600, 400.5, "409"]) {
    assert.throws(
      () => new AppError("Lỗi", code),
      RangeError
    );
  }
});