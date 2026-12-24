import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "../../src/app.js";

let server;
let baseUrl;

before(async () => {
    server = app.listen(0, "127.0.0.1");

    await once(server, "listening");

    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
    if (server?.listening) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("API health vẫn hoạt động bình thường", async () => {
    const response = await fetch(`${baseUrl}/health`);

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.success, true);
});

test("Customer Router yêu cầu đăng nhập", async () => {
    const response = await fetch(`${baseUrl}/customers`);

    assert.equal(response.status, 401);

    const body = await response.json();

    assert.equal(body.success, false);
});

test("Customer Router từ chối token không hợp lệ", async () => {
    const response = await fetch(`${baseUrl}/customers`, {
        headers: {
            Authorization: "Bearer invalid-token",
        },
    });

    assert.equal(response.status, 401);

    const body = await response.json();

    assert.equal(body.success, false);
});