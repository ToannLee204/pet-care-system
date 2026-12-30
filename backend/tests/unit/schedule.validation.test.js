import test from "node:test";
import assert from "node:assert/strict";

import * as shift
    from "../../src/modules/shift/shift.validation.js";

import * as schedule
    from "../../src/modules/employee-schedule/employee-schedule.validation.js";

// Dữ liệu ca làm việc mẫu
const body = {
    name: " Ca sáng ",
    startTime: "08:00",
    endTime: "12:00"
};

// Tham số ID mẫu trên URL
const params = {
    id: "1"
};

// Dữ liệu phân ca mẫu
const assignment = {
    employeeId: 2,
    shiftId: 1,
    workDate: "2028-02-29"
};

// TC01 - Kiểm tra tạo ca và chuẩn hóa thời gian
test("Tạo ca và chuẩn hóa giờ", () => {
    const result = shift.createShiftSchema.parse({
        body
    });

    assert.equal(
        result.body.name,
        "Ca sáng"
    );

    assert.equal(
        result.body.startTime,
        "08:00:00"
    );
});

// TC02 - Kiểm tra dữ liệu ca không hợp lệ
test("Chặn ca không hợp lệ", () => {
    const invalidData = [
        { startTime: "08:05" },
        { endTime: "08:00" },
        { endTime: "07:00" },
        { status: "ACTIVE" },
        { name: " " },
        { description: "ế".repeat(22000) }
    ];

    for (const patch of invalidData) {
        const result = shift.createShiftSchema.safeParse({
            body: {
                ...body,
                ...patch
            }
        });

        assert.equal(result.success, false);
    }
});

// TC03 - Kiểm tra cập nhật ca và ID trên URL
test("Kiểm tra cập nhật ca mẫu", () => {
    const result = shift.updateShiftSchema.parse({
        params,
        body: {
            endTime: "11:45"
        }
    });

    assert.equal(
        result.params.id,
        1
    );

    assert.equal(
        result.body.endTime,
        "11:45:00"
    );

    const emptyBody = shift.updateShiftSchema.safeParse({
        params,
        body: {}
    });

    assert.equal(
        emptyBody.success,
        false
    );

    const invalidId = shift.getShiftByIdSchema.safeParse({
        params: {
            id: "01"
        }
    });

    assert.equal(
        invalidId.success,
        false
    );
});

// TC04 - Kiểm tra dữ liệu phân ca
test("Kiểm tra tạo phân ca", () => {
    const schema = schedule.createEmployeeScheduleSchema;

    const result = schema.safeParse({
        body: assignment
    });

    assert.equal(
        result.success,
        true
    );

    const invalidData = [
        { workDate: "2027-02-29" },
        { employeeId: "2" },
        { status: "OFF" }
    ];

    for (const patch of invalidData) {
        const invalidResult = schema.safeParse({
            body: {
                ...assignment,
                ...patch
            }
        });

        assert.equal(
            invalidResult.success,
            false
        );
    }
});

// TC05 - Kiểm tra phạm vi bộ lọc của Admin và nhân viên
test("Tách bộ lọc ADMIN và STAFF", () => {
    const query = {
        employeeId: "2"
    };

    const adminResult =
        schedule.getEmployeeSchedulesSchema.parse({
            query
        });

    assert.equal(
        adminResult.query.employeeId,
        2
    );

    const staffResult =
        schedule.getMySchedulesSchema.safeParse({
            query
        });

    assert.equal(
        staffResult.success,
        false
    );

    const invalidDate =
        schedule.getMySchedulesSchema.safeParse({
            query: {
                fromDate: "2027-01-20",
                toDate: "2027-01-10"
            }
        });

    assert.equal(
        invalidDate.success,
        false
    );
});

// TC06 - Kiểm tra trạng thái ca mẫu và phân ca
test("Không dùng lẫn trạng thái ca mẫu và phân ca", () => {
    const input = {
        params,
        body: {
            status: "OFF"
        }
    };

    const shiftResult =
        shift.changeShiftStatusSchema.safeParse(input);

    const scheduleResult =
        schedule.changeEmployeeScheduleStatusSchema.safeParse(input);

    assert.equal(
        shiftResult.success,
        false
    );

    assert.equal(
        scheduleResult.success,
        true
    );
});