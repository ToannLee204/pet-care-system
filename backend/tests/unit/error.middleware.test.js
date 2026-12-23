import { test } from "node:test";
import assert from "node:assert/strict";
import Sequelize from "sequelize";

import { HTTP_STATUS } from "../../src/constants/http-status.constant.js";
import { AppError } from "../../src/errors/app.error.js";
import { errorHandler } from "../../src/middlewares/error.middleware.js";

function runHandler(error) {
    const req = { method: "POST", route: { path: "/test" } };
    const res = {
        headersSent: false,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            return { statusCode: this.statusCode, body };
        },
    };

    return errorHandler(error, req, res, () => assert.fail("Không được gọi next"));
}

test("Middleware nhận đủ bốn tham số của Express", () => {
    assert.equal(errorHandler.length, 4);
});

test("Giữ mã 409 và thông báo trùng lịch của AppError", () => {
    const message = "Nhân viên đã có lịch trong khung giờ này";
    const result = runHandler(new AppError(message, HTTP_STATUS.CONFLICT));
    assert.deepEqual(result, {
        statusCode: 409,
        body: { success: false, message, errors: null },
    });
});

test("Giữ danh sách lỗi validation đã chuẩn bị cho khách hàng", () => {
    const details = [{ field: "weight", message: "Cân nặng phải lớn hơn 0" }];
    const error = new AppError("Dữ liệu không hợp lệ", HTTP_STATUS.UNPROCESSABLE_ENTITY, details);
    const result = runHandler(error);
    assert.equal(result.statusCode, 422);
    assert.deepEqual(result.body.errors, details);
});

for (const [name, error, code] of [
    ["Trùng khóa duy nhất", new Sequelize.UniqueConstraintError({}), 409],
    ["Vi phạm khóa ngoại", new Sequelize.ForeignKeyConstraintError({ parent: new Error("Foreign key") }), 409],
    ["Validation của Model", new Sequelize.ValidationError("Chi tiết nội bộ"), 422],
    ["JSON sai định dạng", { type: "entity.parse.failed", status: 400 }, 400],
    ["Request quá lớn", { type: "entity.too.large", status: 413 }, 413],
    ["Kiểu mã hóa không hỗ trợ", { type: "encoding.unsupported", status: 415 }, 415],
]) {
    test(name, () => {
        const result = runHandler(error);
        assert.equal(result.statusCode, code);
        assert.equal(result.body.success, false);
        assert.equal(result.body.errors, null);
        assert.ok(result.body.message);
        assert.doesNotMatch(JSON.stringify(result.body), /Chi tiết nội bộ/);
    });
}

test("Ẩn thông tin nội bộ khi xảy ra lỗi máy chủ", (t) => {
    const original = console.error;
    const log = [];
    t.after(() => { console.error = original; });
    console.error = (...args) => log.push(args);

    for (const error of [
        new Error("SELECT password_hash FROM users"),
        new AppError("Chi tiết nội bộ", HTTP_STATUS.INTERNAL_SERVER_ERROR),
        new SyntaxError("Lỗi lập trình"),
    ]) {
        assert.deepEqual(runHandler(error), {
            statusCode: 500,
            body: { success: false, message: "Đã xảy ra lỗi hệ thống", errors: null },
        });
    }

    assert.doesNotMatch(JSON.stringify(log), /password_hash|Chi tiết nội bộ/);
});

test("Chuyển lỗi cho next khi đã gửi header", () => {
    const error = new Error("Đã gửi header");
    const calls = [];
    errorHandler(error, {}, { headersSent: true }, (err) => calls.push(err));
    assert.equal(calls.length, 1);
    assert.equal(calls[0], error);
});
