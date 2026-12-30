import assert from "node:assert/strict";
import test from "node:test";

import {
    createScheduleRules
} from "../../src/modules/employee-schedule/employee-schedule.rules.js";

// Khởi tạo quy tắc với mỗi khung giờ dài 15 phút
const rules = createScheduleRules(15);

const employee = {
    id: 2,
    userId: 3,
    status: "ACTIVE",
    hireDate: "2026-01-01",
};

// Ngày làm việc mẫu
const workDate = "2027-01-10";

// Ca sáng
const morning = {
    id: 1,
    startTime: "08:00:00",
    endTime: "12:00:00",
    status: "ACTIVE"
};

// Ca chiều
const afternoon = {
    id: 2,
    startTime: "12:00",
    endTime: "16:00",
    status: "ACTIVE"
};

// Ca có thời gian giao với ca sáng và ca chiều
const crossing = {
    id: 3,
    startTime: "11:00",
    endTime: "15:00",
    status: "ACTIVE"
};

// Tạo dữ liệu phân ca mẫu tương tự kết quả truy vấn Sequelize
function row(id, shift, changes = {}) {
    return {
        id,
        employeeId: employee.id,
        workDate,
        shiftId: shift.id,
        shift,
        status: "WORKING",
        ...changes
    };
}

const first = row(11, morning);
const second = row(12, afternoon);

const off = row(11, morning, {
    status: "OFF",
    note: "Nghỉ phép"
});

// Hàm hỗ trợ kiểm tra điều kiện phân ca
// Kiểm tra phân ca với thời điểm cố định trước ngày làm việc mẫu.
function issue(shift, schedules, changes = {}) {
    return rules.assignmentIssue(
        {
            employee,
            shift,
            workDate,
            schedules,
            ...changes,
        },
        Date.parse("2027-01-09T12:00:00+07:00")
    );
}

// Hàm hỗ trợ kiểm tra đủ thời gian thực hiện dịch vụ
function covers(schedules, changes = {}) {
    return rules.coversWorkingTime({
        employeeId: employee.id,
        workDate,
        schedules,
        startTime: "11:00",
        requiredSlots: 5,
        allowAdjacent: true,
        ...changes
    });
}

// Tạo dữ liệu lịch hẹn mẫu theo múi giờ Việt Nam
function appointment(start, end, changes = {}) {
    return {
        id: 21,
        employeeId: employee.id,
        status: "CONFIRMED",

        startTime: new Date(
            workDate + "T" + start + ":00+07:00"
        ),

        endTime: new Date(
            workDate + "T" + end + ":00+07:00"
        ),

        ...changes
    };
}

const affected = rules.findAffectedAppointmentId;

// TC01 - Kiểm tra thời gian ca hợp lệ
test("Chấp nhận thời gian ca hợp lệ", () => {
    assert.ok(
        rules.isValidShiftRange(morning)
    );

    assert.ok(
        rules.isValidShiftRange({
            startTime: "00:00",
            endTime: "00:15:00"
        })
    );

    assert.ok(
        rules.isValidShiftRange({
            startTime: "23:30",
            endTime: "23:45"
        })
    );
});

// TC02 - Kiểm tra thời gian ca không hợp lệ
test("Từ chối thời gian ca không hợp lệ", () => {
    const invalidTimes = [
        "8:00",
        "08:05",
        "08:15:01",
        "24:00",
        "08:60",
        null,
        800,
        " 08:00"
    ];

    for (const time of invalidTimes) {
        assert.equal(
            rules.isValidShiftRange({
                ...morning,
                startTime: time
            }),
            false
        );

        assert.equal(
            rules.isValidShiftRange({
                ...morning,
                endTime: time
            }),
            false
        );
    }

    for (const endTime of ["08:00", "02:00", "08:01"]) {
        assert.equal(
            issue({ ...morning, endTime }, []),
            "INVALID_SHIFT_TIME"
        );
    }

    assert.throws(
        () => createScheduleRules(0),
        RangeError
    );
});

// TC03 - Kiểm tra ngày làm việc
test("Kiểm tra ngày làm việc hợp lệ", () => {
    assert.equal(
        issue(morning, [], {
            workDate: "2028-02-29"
        }),
        null
    );

    const invalidDates = [
        "2027-02-29",
        "2027-04-31",
        "10/01/2027",
        null
    ];

    for (const date of invalidDates) {
        assert.throws(
            () => issue(morning, [], {
                workDate: date
            }),
            RangeError
        );
    }
});

// TC04 - Kiểm tra trạng thái nhân viên
test("Chỉ phân ca cho nhân viên còn hoạt động", () => {
    assert.equal(
        issue(morning, [], {
            employee: null
        }),
        "EMPLOYEE_NOT_FOUND"
    );

    assert.equal(
        issue(morning, [], {
            employee: {
                ...employee,
                deletedAt: new Date()
            }
        }),
        "EMPLOYEE_NOT_FOUND"
    );

    assert.equal(
        issue(morning, [], {
            employee: {
                ...employee,
                status: "INACTIVE"
            }
        }),
        "EMPLOYEE_INACTIVE"
    );

    // Khóa tài khoản không tự thay đổi trạng thái làm việc
    assert.equal(
        issue(morning, [], {
            employee: {
                ...employee,
                user: {
                    status: "LOCKED"
                }
            }
        }),
        null
    );
});

// TC05 - Kiểm tra trạng thái ca mẫu
test("Từ chối ca mẫu không tồn tại hoặc ngừng hoạt động", () => {
    assert.equal(
        issue(null, []),
        "SHIFT_NOT_FOUND"
    );

    assert.equal(
        issue({
            ...morning,
            deletedAt: new Date()
        }, []),
        "SHIFT_NOT_FOUND"
    );

    const stopped = {
        ...morning,
        status: "INACTIVE"
    };

    assert.equal(
        issue(stopped, []),
        "SHIFT_INACTIVE"
    );

    assert.equal(
        issue(stopped, [off], {
            currentId: off.id
        }),
        "SHIFT_INACTIVE"
    );
});

// TC06 - Kiểm tra phân trùng ca và trạng thái OFF
test("Ca OFF vẫn giữ khóa duy nhất nhưng không chiếm giờ", () => {
    assert.equal(
        issue(morning, [first]),
        "DUPLICATE_SCHEDULE"
    );

    assert.equal(
        issue(morning, [off]),
        "DUPLICATE_SCHEDULE"
    );

    assert.equal(
        issue(crossing, [off]),
        null
    );

    assert.equal(
        issue(morning, [off], {
            currentId: off.id
        }),
        null
    );

    assert.equal(
        issue(afternoon, [first, second], {
            currentId: first.id
        }),
        "DUPLICATE_SCHEDULE"
    );
});

// TC07 - Kiểm tra bật lại ca đã nghỉ
test("Bật lại ca phải kiểm tra các ca đã phân khác", () => {
    const schedules = [
        off,
        row(13, crossing)
    ];

    const before = structuredClone(schedules);

    assert.equal(
        issue(morning, schedules, {
            currentId: off.id
        }),
        "OVERLAPPING_SHIFT"
    );

    assert.deepEqual(schedules, before);

    assert.equal(
        issue(afternoon, [first], {
            currentId: 99
        }),
        "SCHEDULE_NOT_FOUND"
    );
});

// TC08 - Kiểm tra giao nhau giữa các ca
test("Cho phép ca liền nhau và từ chối ca chồng nhau", () => {
    assert.equal(
        issue(afternoon, [first]),
        null
    );

    assert.equal(
        issue(morning, [second]),
        null
    );

    const overlapTimes = [
        ["07:00", "08:15"],
        ["11:45", "15:00"],
        ["08:00", "12:00"],
        ["09:00", "11:00"],
        ["07:00", "13:00"]
    ];

    for (const [startTime, endTime] of overlapTimes) {
        assert.equal(
            issue({
                ...crossing,
                startTime,
                endTime
            }, [first]),
            "OVERLAPPING_SHIFT"
        );
    }
});

// TC09 - Kiểm tra toàn bộ khoảng giờ hợp lệ trong ngày
test("Đối chiếu toàn bộ khoảng giờ với ca 08:00 đến 12:00", () => {

    // Chuyển số thứ tự khung 15 phút thành giờ
    function clock(index) {
        const hours = String(
            Math.floor(index / 4)
        ).padStart(2, "0");

        const minutes = [
            "00",
            "15",
            "30",
            "45"
        ][index % 4];

        return hours + ":" + minutes;
    }

    for (let a = 0; a < 95; a++) {
        for (let b = a + 1; b < 96; b++) {
            let busy = false;

            for (let i = a; i < b; i++) {
                if (i >= 32 && i < 48) {
                    busy = true;
                }
            }

            const candidate = {
                ...crossing,
                startTime: clock(a),
                endTime: clock(b)
            };

            assert.equal(
                issue(candidate, [first]),
                busy ? "OVERLAPPING_SHIFT" : null
            );
        }
    }
});

// TC10 - Kiểm tra nhân viên khác và ngày khác
test("Không sử dụng ca của nhân viên khác hoặc ngày khác", () => {
    const changesList = [
        {
            employeeId: employee.userId
        },
        {
            workDate: "2027-01-11"
        }
    ];

    for (const changes of changesList) {
        assert.equal(
            issue(morning, [
                { ...first, ...changes }
            ]),
            null
        );

        assert.equal(
            covers([
                first,
                { ...second, ...changes }
            ]),
            false
        );
    }
});

// TC11 - Kiểm tra dữ liệu phân ca bị thiếu
test("Từ chối dữ liệu phân ca không đầy đủ", () => {
    assert.throws(
        () => issue(crossing, [
            { ...first, shift: null }
        ]),
        RangeError
    );

    assert.throws(
        () => covers([
            { ...first, status: "UNKNOWN" }
        ]),
        RangeError
    );

    assert.throws(
        () => covers([first], {
            employeeId: undefined
        }),
        RangeError
    );
});

// TC12 - Kiểm tra thời lượng 75 phút tương ứng 5 khung
test("Kiểm tra đủ thời gian thực hiện dịch vụ 75 phút", () => {
    const input = {
        startTime: "09:00"
    };

    assert.equal(
        covers([
            row(1, {
                ...morning,
                endTime: "10:15"
            })
        ], input),
        true
    );

    assert.equal(
        covers([
            row(1, {
                ...morning,
                endTime: "10:00"
            })
        ], input),
        false
    );

    assert.equal(
        covers([first], {
            startTime: "10:45",
            allowAdjacent: false
        }),
        true
    );
});

// TC13 - Kiểm tra chính sách nối hai ca liên tiếp
test("Kiểm tra thời gian dịch vụ đi qua hai ca liền nhau", () => {
    const rows = Object.freeze([
        second,
        first
    ]);

    assert.equal(
        covers(rows, {
            allowAdjacent: true
        }),
        true
    );

    assert.equal(
        covers(rows, {
            allowAdjacent: false
        }),
        false
    );

    assert.throws(
        () => covers(rows, {
            allowAdjacent: undefined
        }),
        TypeError
    );
});

// TC14 - Kiểm tra khoảng nghỉ và số khung không hợp lệ
test("Không nối giờ qua khoảng nghỉ hoặc ca OFF", () => {
    assert.equal(
        covers([
            first,
            row(12, {
                ...afternoon,
                startTime: "12:15"
            })
        ]),
        false
    );

    assert.equal(
        covers([off, second]),
        false
    );

    assert.equal(
        covers([]),
        false
    );

    for (const requiredSlots of [0, -1, 1.5, "5", 100]) {
        assert.equal(
            covers([first], {
                requiredSlots
            }),
            false
        );
    }

    assert.equal(
        covers([first], {
            startTime: "08:01"
        }),
        false
    );
});

// TC15 - Kiểm tra trạng thái lịch hẹn khi cho nhân viên nghỉ
test("Chặn nghỉ ca khi còn lịch hẹn đang chiếm giờ", () => {
    const busyStatuses = [
        "PENDING",
        "CONFIRMED",
        "CHECKED_IN",
        "IN_PROGRESS"
    ];

    for (const status of busyStatuses) {
        assert.equal(
            affected(first, null, [
                appointment("09:00", "10:15", {
                    status
                })
            ]),
            21
        );
    }

    const releasedStatuses = [
        "READY_FOR_PICKUP",
        "COMPLETED",
        "CANCELLED",
        "REJECTED",
        "NO_SHOW"
    ];

    for (const status of releasedStatuses) {
        assert.equal(
            affected(first, null, [
                appointment("09:00", "10:15", {
                    status
                })
            ]),
            null
        );
    }
});

// TC16 - Kiểm tra ảnh hưởng khi thay đổi giờ ca
test("Chặn thay đổi ca làm gián đoạn lịch hẹn", () => {
    const items = [
        appointment("09:00", "10:15")
    ];

    assert.equal(
        affected(first, {
            startTime: "09:00",
            endTime: "10:15"
        }, items),
        null
    );

    assert.equal(
        affected(first, {
            ...morning,
            startTime: "09:15"
        }, items),
        21
    );

    assert.equal(
        affected(first, {
            ...morning,
            endTime: "10:00"
        }, items),
        21
    );

    assert.equal(
        affected(off, null, items),
        null
    );
});

// TC17 - Kiểm tra đúng nhân viên thực hiện lịch hẹn
test("Kiểm tra employeeId thay vì requestedEmployeeId", () => {
    const items = [
        appointment("07:00", "08:00"),

        appointment("12:00", "13:00"),

        appointment("09:00", "10:00", {
            employeeId: 8,
            requestedEmployeeId: 2
        }),

        appointment("09:00", "10:00", {
            startTime: new Date("2027-01-11T02:00Z"),
            endTime: new Date("2027-01-11T03:00Z")
        })
    ];

    assert.equal(
        affected(first, null, items),
        null
    );

    items.push(
        appointment("08:00", "08:15", {
            id: 26,
            requestedEmployeeId: 8
        })
    );

    assert.equal(
        affected(first, null, items),
        26
    );
});

// TC18 - Kiểm tra lịch hẹn đi qua hai ca
test("Bảo vệ lịch hẹn đi qua thời điểm giao ca", () => {
    const items = [
        appointment("11:45", "12:30")
    ];

    assert.equal(
        affected(first, {
            ...morning,
            startTime: "09:00"
        }, items),
        null
    );

    assert.equal(
        affected(first, {
            ...morning,
            endTime: "11:45"
        }, items),
        21
    );

    assert.equal(
        affected(second, {
            ...afternoon,
            startTime: "12:15"
        }, items),
        21
    );

    assert.equal(
        affected(second, null, items),
        21
    );
});

// TC19 - Kiểm tra dữ liệu lịch hẹn và liên kết ca bị lỗi
test("Từ chối dữ liệu sai liên kết hoặc sai kiểu thời gian", () => {
    assert.throws(
        () => covers([
            { ...first, shift: afternoon }
        ]),
        RangeError
    );

    const invalidData = [
        { status: undefined },
        { startTime: "09:00" },
        { endTime: new Date(NaN) }
    ];

    for (const changes of invalidData) {
        assert.throws(
            () => affected(first, null, [
                appointment("09:00", "10:00", changes)
            ]),
            RangeError
        );
    }
});

// TC20 - Kiểm tra múi giờ Việt Nam tại thời điểm đầu ngày
test("Kiểm tra ca 00:00 theo múi giờ Việt Nam", () => {
    const early = row(15, {
        ...morning,
        startTime: "00:00",
        endTime: "01:00"
    });

    const items = [
        appointment("00:00", "00:15", {
            startTime: new Date("2027-01-09T17:00Z"),
            endTime: new Date("2027-01-09T17:15Z")
        })
    ];

    assert.equal(
        affected(early, null, items),
        21
    );

    assert.equal(
        affected({
            ...early,
            workDate: "2027-01-09"
        }, null, items),
        null
    );
});