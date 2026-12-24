import test from "node:test";
import assert from "node:assert/strict";
import { phoneSchema } from "../../src/validations/phone.validation.js";

test("Chuẩn hóa số điện thoại hợp lệ", () => {
    const inputs = [
        "0912345678",
        "0912 345 678",
        "0912.345.678",
        "0912-345-678",
        "+84 912 345 678",
    ];

    for (const input of inputs) {
        assert.equal(phoneSchema.parse(input), "0912345678");
    }
});

test("Chấp nhận số điện thoại 11 chữ số", () => {
    assert.equal(
        phoneSchema.parse("01234567890"),
        "01234567890"
    );
});

test("Từ chối số điện thoại không hợp lệ", () => {
    const inputs = [
        "",
        null,
        undefined,
        "123456",
        "09123abc78",
        "012345678901",
        "1912345678",
        912345678,
    ];

    for (const input of inputs) {
        const result = phoneSchema.safeParse(input);

        assert.equal(result.success, false);
    }
});