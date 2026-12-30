import test from "node:test";
import assert from "node:assert/strict";

import {
    parseAppointmentStart,
    buildAppointmentWindow,
    canBookOnline,
    getPendingExpiry,
    isPendingExpired,
    canCustomerChange,
    canMarkNoShow,
} from "../../src/modules/appointment/appointment.rules.js";


// Dữ liệu kiểm thử cố định, không phụ thuộc thời gian thực tế.
const day = "2027-01-10";

const start = new Date(
    "2027-01-10T09:00:00+07:00"
);

const confirmed = {
    status: "CONFIRMED",
    startTime: start,
    checkedInAt: null,
};


// Tạo thời điểm cách giờ hẹn 09:00 một số phút.
function at(minutes) {
    return new Date(
        start.getTime() + minutes * 60_000
    );
}


// Kiểm tra 1: Múi giờ Việt Nam.
test("Đầu ngày Việt Nam", () => {
    const value = parseAppointmentStart(
        day,
        "00:00:00"
    );

    assert.equal(
        value.toISOString(),
        "2027-01-09T17:00:00.000Z"
    );
});


// Kiểm tra 2: Ngày nhuận và ngày không tồn tại.
test("Kiểm tra ngày thực", () => {
    assert.doesNotThrow(() =>
        parseAppointmentStart(
            "2028-02-29",
            "09:00"
        )
    );

    assert.throws(
        () => parseAppointmentStart(
            "2027-02-29",
            "09:00"
        ),
        RangeError
    );
});


// Kiểm tra 3: Giờ sai định dạng hoặc lệch khung.
test("Chặn giờ sai", () => {
    const invalidTimes = [
        "9:00",
        "09:10",
        "09:15:01",
        "24:00",
    ];

    for (const time of invalidTimes) {
        assert.throws(
            () => parseAppointmentStart(day, time),
            RangeError
        );
    }
});


// Kiểm tra 4: Tính đúng thời lượng và số khung giờ.
test("75 phút cần đúng 5 khung", () => {
    const result = buildAppointmentWindow(
        day,
        "09:00",
        75
    );

    assert.deepEqual(
        result.startTime,
        start
    );

    assert.deepEqual(
        result.endTime,
        at(75)
    );

    assert.equal(
        result.requiredSlots,
        5
    );

    assert.deepEqual(
        result.slotTimes,
        [
            at(0),
            at(15),
            at(30),
            at(45),
            at(60),
        ]
    );
});


// Kiểm tra 5: Thời lượng không hợp lệ hoặc vượt ngày.
test("Chặn thời lượng sai và lịch qua ngày", () => {
    const invalidDurations = [
        0,
        -15,
        20,
        "30",
        1.5,
    ];

    for (const duration of invalidDurations) {
        assert.throws(
            () => buildAppointmentWindow(
                day,
                "09:00",
                duration
            ),
            RangeError
        );
    }

    assert.throws(
        () => buildAppointmentWindow(
            day,
            "23:45",
            30
        ),
        RangeError
    );
});


// Kiểm tra 6: Giới hạn đặt trước tối đa 30 ngày.
test("Giờ tương lai và giới hạn 30 ngày", () => {
    // Giờ hẹn đã qua.
    assert.equal(
        canBookOnline(start, at(1)),
        false
    );

    // Giờ hẹn trùng thời điểm hiện tại.
    assert.equal(
        canBookOnline(start, start),
        false
    );

    // Giờ hẹn trong tương lai.
    assert.equal(
        canBookOnline(start, at(-1)),
        true
    );

    // Đúng giới hạn 30 ngày.
    assert.equal(
        canBookOnline(
            start,
            at(-30 * 1440)
        ),
        true
    );

    // Vượt giới hạn 30 ngày một phút.
    assert.equal(
        canBookOnline(
            start,
            at(-30 * 1440 - 1)
        ),
        false
    );

    // Giờ hẹn không nằm ở đầu khung 15 phút.
    assert.equal(
        canBookOnline(
            at(1),
            at(-1)
        ),
        false
    );
});


// Kiểm tra 7: Thời hạn giữ chỗ.
test("Giữ tối đa 30 phút hoặc tới giờ hẹn", () => {
    // Đặt trước 60 phút, giữ tối đa 30 phút.
    assert.deepEqual(
        getPendingExpiry(
            start,
            at(-60)
        ),
        at(-30)
    );

    // Đặt trước 15 phút, chỉ giữ tới giờ bắt đầu.
    assert.deepEqual(
        getPendingExpiry(
            start,
            at(-15)
        ),
        start
    );

    // Không được tạo lịch đã đến giờ bắt đầu.
    assert.throws(
        () => getPendingExpiry(
            start,
            start
        ),
        RangeError
    );
});


// Kiểm tra 8: Lịch chờ hết hạn và lịch đã xác nhận.
test("Chỉ PENDING hết hạn tại đúng mốc", () => {
    const pending = {
        status: "PENDING",
        startTime: start,
        expiredAt: at(-30),
    };

    // Trước hạn một phút.
    assert.equal(
        isPendingExpired(
            pending,
            at(-31)
        ),
        false
    );

    // Đúng thời điểm hết hạn.
    assert.equal(
        isPendingExpired(
            pending,
            at(-30)
        ),
        true
    );

    // Lịch đã xác nhận không bị xử lý hết hạn chờ.
    assert.equal(
        isPendingExpired(
            confirmed,
            at(1)
        ),
        false
    );
});


// Kiểm tra 9: Thời hạn khách hàng tự đổi hoặc hủy lịch.
test("Còn đúng 2 giờ được đổi hoặc hủy", () => {
    // Còn đúng 120 phút.
    assert.equal(
        canCustomerChange(
            confirmed,
            at(-120)
        ),
        true
    );

    // Chỉ còn 119 phút.
    assert.equal(
        canCustomerChange(
            confirmed,
            at(-119)
        ),
        false
    );

    // Đã tiếp nhận thú cưng.
    assert.equal(
        canCustomerChange(
            {
                status: "CHECKED_IN",
            },
            at(-180)
        ),
        false
    );
});


// Kiểm tra 10: Không đổi lịch PENDING đã hết hạn.
test("Không đổi lịch chờ đã hết hạn", () => {
    const pending = {
        status: "PENDING",
        startTime: start,
        expiredAt: at(-150),
    };

    // Lịch vẫn còn thời hạn giữ chỗ.
    assert.equal(
        canCustomerChange(
            pending,
            at(-151)
        ),
        true
    );

    // Đã hết hạn dù giờ hẹn còn cách hơn 2 giờ.
    assert.equal(
        canCustomerChange(
            pending,
            at(-150)
        ),
        false
    );
});


// Kiểm tra 11: Điều kiện đánh dấu khách vắng mặt.
test("Đánh dấu vắng từ phút thứ 15", () => {
    // Chưa đủ thời gian chờ.
    assert.equal(
        canMarkNoShow(
            confirmed,
            at(14)
        ),
        false
    );

    // Đã đủ 15 phút.
    assert.equal(
        canMarkNoShow(
            confirmed,
            at(15)
        ),
        true
    );

    // Khách đã đến và được tiếp nhận.
    assert.equal(
        canMarkNoShow(
            {
                ...confirmed,
                checkedInAt: at(5),
            },
            at(16)
        ),
        false
    );

    // Lịch chưa được xác nhận.
    assert.equal(
        canMarkNoShow(
            {
                status: "PENDING",
            },
            at(16)
        ),
        false
    );
});