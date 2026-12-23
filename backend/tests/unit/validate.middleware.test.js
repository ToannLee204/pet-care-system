import { test } from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../src/errors/app.error.js";
import { validate } from "../../src/middlewares/validate.middleware.js";

// Giả lập kết quả của schema để kiểm tra riêng middleware, không mở cổng HTTP.
test("Truyền đúng ba nguồn dữ liệu và chỉ lưu kết quả schema đã chuẩn hóa", async () => {
    const body = Object.freeze({ name: "  Bông  " });
    const params = Object.freeze({ id: "25" });
    const query = Object.freeze({ preview: "false" });
    const req = { body, params, get query() { return query; } };
    const data = { body: { name: "Bông" }, params: { id: 25 }, query: { preview: false } };
    const schema = {
        async safeParseAsync(input) {
            assert.deepEqual(input, { body, params, query });
            return { success: true, data };
        },
    };
    const calls = [];
    await validate(schema)(req, {}, (...args) => calls.push(args));
    assert.deepEqual(calls, [[]]);
    assert.deepEqual(req.validated, data);
    assert.equal(req.body.name, "  Bông  ");
    assert.equal(req.query.preview, "false");
    assert.equal(req.params.id, "25");
});

test("Gửi AppError 422 đúng một lần, giữ đường dẫn lồng nhau và bỏ giá trị đầu vào", async () => {
    const issues = [
        { path: ["body", "items", 0, "weight"], message: "Cân nặng sai", input: "private" },
        { path: ["params", "id"], message: "Mã sai" },
        { path: ["query", "page"], message: "Trang sai" },
        { path: [], message: "Lỗi toàn bộ request" },
    ];
    const schema = { safeParseAsync: async () => ({ success: false, error: { issues } }) };
    const req = {};
    const calls = [];
    await validate(schema)(req, {}, (error) => calls.push(error));
    assert.equal(calls.length, 1);
    assert.ok(calls[0] instanceof AppError);
    assert.equal(calls[0].statusCode, 422);
    assert.equal(calls[0].message, "Dữ liệu không hợp lệ");
    assert.deepEqual(calls[0].errors, [
        { field: "body.items.0.weight", message: "Cân nặng sai" },
        { field: "params.id", message: "Mã sai" },
        { field: "query.page", message: "Trang sai" },
        { field: "request", message: "Lỗi toàn bộ request" },
    ]);
    assert.equal(req.validated, undefined);
});

test("Để Express 5 tiếp nhận lỗi bất ngờ của schema", async () => {
    const failure = new Error("Lỗi trong schema");
    const schema = { async safeParseAsync() { throw failure; } };
    await assert.rejects(
        validate(schema)({}, {}, () => assert.fail("Không được gọi next")),
        (err) => err === failure
    );
});
