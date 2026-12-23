import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "../fixtures/validation.app.js";

test("Kiểm tra validation qua HTTP trên Express 5", async (t) => {
    const server = app.listen(0, "127.0.0.1");
    t.after(() => {
        server.close();
        server.closeAllConnections?.();
    });
    await once(server, "listening");
    const base = `http://127.0.0.1:${server.address().port}/test/pets`;

    async function post(path, body, status) {
        const response = await fetch(base + path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: typeof body === "string" ? body : JSON.stringify(body),
            signal: AbortSignal.timeout(5000),
        });
        const json = await response.json();
        assert.equal(response.status, status);
        assert.equal(json.success, status === 200);
        return json;
    }

    const valid = { name: "  Bông  ", weight: 4.5 };

    await t.test("Đổi id và preview sang đúng kiểu, bỏ khoảng trắng ở tên", async () => {
        const result = await post("/25?preview=true", valid, 200);
        assert.deepEqual(result.data, {
            params: { id: 25 },
            query: { preview: true },
            body: { name: "Bông", weight: 4.5 },
        });
    });

    await t.test("Cả preview=false và khi bỏ preview đều trả false", async () => {
        for (const path of ["/25?preview=false", "/25"]) {
            const result = await post(path, valid, 200);
            assert.equal(result.data.query.preview, false);
        }
    });

    await t.test("Gộp lỗi từ params, query và body vào một phản hồi 422", async () => {
        const result = await post("/abc?preview=abc", { name: " ", weight: -1 }, 422);
        assert.equal(result.message, "Dữ liệu không hợp lệ");
        assert.deepEqual(result.errors.map((e) => e.field).sort(),
            ["body.name", "body.weight", "params.id", "query.preview"]);
    });

    await t.test("Từ chối trường ngoài schema", async () => {
        const result = await post("/25", { ...valid, role: "ADMIN" }, 422);
        assert.equal(result.errors[0].field, "body");
        assert.equal(result.errors[0].message, "Có trường không được phép gửi");
    });

    await t.test("Từ chối cân nặng sai kiểu, không dương hoặc vượt DECIMAL(6,2)", async () => {
        for (const weight of ["4.5", true, null, 0, -1, 4.567, 10000]) {
            const result = await post("/25", { ...valid, weight }, 422);
            assert.equal(result.errors[0].field, "body.weight");
        }
    });

    await t.test("Từ chối mã sai, query lặp và query ngoài schema", async () => {
        for (const path of ["/0", "/1e2", "/4294967296", "/25?preview=true&preview=false", "/25?role=ADMIN"]) {
            await post(path, valid, 422);
        }
    });

    await t.test("JSON sai cú pháp đi qua errorHandler và trả 400", async () => {
        const result = await post("/25", '{"weight":}', 400);
        assert.equal(result.errors, null);
        assert.equal(result.message, "Nội dung yêu cầu sai định dạng");
    });
});
