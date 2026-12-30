import test from "node:test";

import assert from "node:assert/strict";

import {
    buildImmediateWindow,
    isCurrentWalkInSlot,
} from "../../src/modules/appointment/appointment-walk-in.rules.js";

import {
    bookingBodySchema,
    walkInBodySchema,
    createPhoneSchema,
    createWalkInSchema,
} from "../../src/modules/appointment/appointment-booking.validation.js";


// Tạo thời điểm cố định theo múi giờ Việt Nam.
function at(time) {
    return new Date(
        "2027-01-10T" + time + "+07:00"
    );
}


// Kiểm tra 1: Khách đến đúng đầu khung giờ.
test("09:00, 60 phút giữ 4 khung", () => {
    const plan = buildImmediateWindow(
        at("09:00:00"),
        60
    );

    assert.equal(
        plan.slotTimes.length,
        4
    );

    assert.deepEqual(
        plan.endTime,
        at("10:00:00")
    );
});


// Kiểm tra 2: Khách đến giữa một khung giờ.
test("09:07, 60 phút giữ 5 khung", () => {
    const plan = buildImmediateWindow(
        at("09:07:00"),
        60
    );

    assert.equal(
        plan.workDate,
        "2027-01-10"
    );

    assert.equal(
        plan.time,
        "09:00"
    );

    assert.deepEqual(
        plan.startTime,
        at("09:07:00")
    );

    assert.deepEqual(
        plan.endTime,
        at("10:07:00")
    );

    assert.deepEqual(
        plan.slotTimes,
        [
            at("09:00:00"),
            at("09:15:00"),
            at("09:30:00"),
            at("09:45:00"),
            at("10:00:00"),
        ]
    );
});


// Kiểm tra 3: Phải giữ cả phần thời gian lẻ cuối dịch vụ.
test("Giữ cả phần lẻ ở cuối lịch", () => {
    const plan = buildImmediateWindow(
        at("09:00:01"),
        15
    );

    assert.equal(
        plan.slotTimes.length,
        2
    );

    assert.deepEqual(
        plan.endTime,
        at("09:15:01")
    );
});


// Kiểm tra 4: Đầu ngày tại Việt Nam.
test("Đầu ngày theo Việt Nam", () => {
    const plan = buildImmediateWindow(
        at("00:03:00"),
        30
    );

    assert.equal(
        plan.workDate,
        "2027-01-10"
    );

    assert.equal(
        plan.slotTimes[0].toISOString(),
        "2027-01-09T17:00:00.000Z"
    );
});


// Kiểm tra 5: Không cho phép dịch vụ vượt ngày.
test("Chặn lịch vượt ngày và thời lượng sai", () => {
    assert.equal(
        buildImmediateWindow(
            at("23:50:00"),
            15
        ),
        null
    );

    assert.throws(
        () => buildImmediateWindow(
            at("09:00:00"),
            20
        ),
        RangeError
    );
});


// Kiểm tra 6: Không chốt lịch nếu đã chuyển sang khung khác.
test("Sang khung mới phải kiểm tra lại", () => {
    const first = at("09:00:00");

    assert.equal(
        isCurrentWalkInSlot(
            first,
            at("09:14:59")
        ),
        true
    );

    assert.equal(
        isCurrentWalkInSlot(
            first,
            at("09:15:00")
        ),
        false
    );
});


// Dữ liệu khách hàng yêu cầu làm ngay.
const nowBody = {
    petId: 25,
    serviceIds: [1],
    immediate: true,
};


// Dữ liệu đặt trước theo ngày giờ cụ thể.
const later = {
    petId: 25,
    serviceIds: [1],
    workDate: "2027-01-10",
    time: "09:00",
};


// Kiểm tra 7: Phân biệt các hình thức đặt lịch.
test("Tách đúng ba kênh đặt lịch", () => {
    // Tại quầy được yêu cầu phục vụ ngay.
    assert.ok(
        walkInBodySchema.safeParse(
            nowBody
        ).success
    );

    // Tại quầy được đặt trước.
    assert.ok(
        walkInBodySchema.safeParse(
            later
        ).success
    );

    // Khách online không được yêu cầu phục vụ ngay.
    assert.equal(
        bookingBodySchema.safeParse(
            nowBody
        ).success,
        false
    );

    // Đặt điện thoại phải có ngày giờ.
    assert.equal(
        createPhoneSchema.safeParse({
            query: {},
            body: nowBody,
        }).success,
        false
    );

    // Đặt điện thoại với ngày giờ hợp lệ.
    assert.ok(
        createPhoneSchema.safeParse({
            query: {},
            body: later,
        }).success
    );
});


// Kiểm tra 8: Chặn dữ liệu mâu thuẫn và trường do máy chủ quản lý.
test("Chặn dữ liệu mâu thuẫn và trường lạ", () => {
    const invalidFields = [
        {
            time: "10:00",
        },
        {
            workDate: "2027-01-10",
        },
        {
            customerId: 3,
        },
        {
            bookingSource: "PHONE",
        },
        {
            status: "COMPLETED",
        },
    ];

    for (const extra of invalidFields) {
        assert.equal(
            walkInBodySchema.safeParse({
                ...nowBody,
                ...extra,
            }).success,

            false
        );
    }

    // Không cho phép query ngoài quy định.
    assert.equal(
        createWalkInSchema.safeParse({
            query: {
                extra: "1",
            },
            body: nowBody,
        }).success,

        false
    );
});