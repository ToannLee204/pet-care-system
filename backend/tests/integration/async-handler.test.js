import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";

import { AppError } from "../../src/errors/app.error.js";
import { HTTP_STATUS } from "../../src/constants/http-status.constant.js";
import { errorHandler } from "../../src/middlewares/error.middleware.js";

test("Express 5 chuyển lỗi đến middleware chung", async (t) => {
    const app = express();
    app.use(express.json({ limit: "1kb" }));

    app.get("/test-error", async () => {
        await Promise.resolve();
        throw new AppError("Không tìm thấy thú cưng", HTTP_STATUS.NOT_FOUND);
    });

    app.post("/test-body", (req, res) => res.sendStatus(200));
    app.use(errorHandler);

    const server = app.listen(0, "127.0.0.1");
    t.after(() => {
        server.close();
        server.closeAllConnections?.();
    });
    await once(server, "listening");

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${baseUrl}/test-error`, {
        signal: AbortSignal.timeout(5000),
    });

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
        success: false,
        message: "Không tìm thấy thú cưng",
        errors: null,
    });

    // Hạ giới hạn riêng trong bài test để kiểm tra lỗi 413 với ít dữ liệu.
    for (const [body, status] of [
        ['{"name":}', 400],
        [JSON.stringify({ name: "a".repeat(2048) }), 413],
    ]) {
        const result = await fetch(`${baseUrl}/test-body`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            signal: AbortSignal.timeout(5000),
        });
        assert.equal(result.status, status);
        const json = await result.json();
        assert.equal(json.success, false);
        assert.equal(json.errors, null);
        assert.ok(json.message);
    }
});
