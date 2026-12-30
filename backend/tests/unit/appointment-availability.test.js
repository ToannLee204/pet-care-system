import test from "node:test";

import assert from "node:assert/strict";

import { Op } from "sequelize";

import {
    Employee,
    ReservedSlot,
} from "../../src/models/index.js";

import {
    indexBusySlots,
    getFreeEmployeeIds,
    listAvailableTimes,
    loadAvailabilityDay,
} from "../../src/modules/appointment/appointment-availability.service.js";


// Dữ liệu kiểm thử cố định.
const workDate = "2027-01-10";

const petId = 25;


// Chuyển giờ địa phương thành Date để mô phỏng cột DATETIME.
function at(time) {
    return new Date(
        workDate + "T" + time + ":00+07:00"
    );
}


// Tạo dữ liệu nhân viên làm ca sáng từ 08:00 đến 12:00.
function employee(id) {
    return {
        id,

        schedules: [
            {
                id,

                employeeId: id,

                workDate,

                status: "WORKING",

                shiftId: 1,

                shift: {
                    id: 1,
                    startTime: "08:00",
                    endTime: "12:00",
                },
            },
        ],
    };
}


// Tạo một khung giờ đã được giữ.
function slot(
    employeeId,
    time,
    ownerPetId = 99
) {
    return {
        employeeId,

        petId: ownerPetId,

        slotTime: at(time),
    };
}


// Chuẩn bị dữ liệu tìm giờ trống trong ngày.
function sample(
    rows = [],
    ids = [2],
    totalDuration = 75
) {
    return {
        day: {
            workDate,

            employees: ids.map(employee),
        },

        totalDuration,

        ...indexBusySlots(
            rows,
            petId
        ),
    };
}


// Kiểm tra 1: Tìm giờ trống khi nhân viên đã có lịch.
test("Loại giờ giao với lịch 09:30 đến 10:30", () => {
    const rows = [
        "09:30",
        "09:45",
        "10:00",
        "10:15",
    ].map((time) => slot(2, time));

    const data = sample(rows);

    const result = listAvailableTimes(
        data,
        at("07:00")
    );

    assert.deepEqual(
        result,
        [
            "08:00",
            "08:15",
            "10:30",
            "10:45",
        ]
    );
});


// Kiểm tra 2: Thú cưng đã có lịch với nhân viên khác.
test("Pet bận một khung thì loại tất cả nhân viên", () => {
    const data = sample(
        [
            slot(90, "09:30", petId),
        ],
        [2, 7]
    );

    // Cả hai nhân viên đều rảnh nhưng thú cưng đang bận.
    assert.deepEqual(
        getFreeEmployeeIds(
            data,
            "09:00"
        ),
        []
    );
});


// Kiểm tra 3: Một nhân viên bận nhưng còn nhân viên khác.
test("Còn nhân viên khác đủ thời gian", () => {
    const data = sample(
        [
            slot(2, "09:30"),
        ],
        [2, 7]
    );

    // Nhân viên số 2 bị trùng lịch.
    // Nhân viên số 7 vẫn đủ điều kiện.
    assert.deepEqual(
        getFreeEmployeeIds(
            data,
            "09:00"
        ),
        [7]
    );
});


// Kiểm tra 4: Không ghép thời gian rảnh của hai nhân viên.
test("Không đổi người giữa chừng", () => {
    const data = sample(
        [
            slot(2, "09:30"),
            slot(7, "09:00"),
        ],
        [2, 7],
        60
    );

    // Không nhân viên nào rảnh toàn bộ từ 09:00 đến 10:00.
    assert.deepEqual(
        getFreeEmployeeIds(
            data,
            "09:00"
        ),
        []
    );
});


// Kiểm tra 5: Hai lịch hẹn có thể tiếp giáp.
test("Không chặn hai lịch tiếp giáp", () => {
    const data = sample(
        [
            slot(2, "08:45"),
            slot(2, "10:15"),
        ]
    );

    // Lịch mới từ 09:00 đến 10:15.
    assert.deepEqual(
        getFreeEmployeeIds(
            data,
            "09:00"
        ),
        [2]
    );
});


// Kiểm tra 6: Không trả giờ đã qua, giờ hiện tại hoặc giờ lặp.
test("Loại giờ đã qua, giờ hiện tại và giờ lặp", () => {
    const data = sample(
        [],
        [2, 7],
        60
    );

    const result = listAvailableTimes(
        data,
        at("10:15")
    );

    assert.deepEqual(
        result,
        [
            "10:30",
            "10:45",
            "11:00",
        ]
    );
});


// Kiểm tra 7: Giới hạn đặt lịch trước tối đa 30 ngày.
test("Giới hạn đặt trước 30 ngày", () => {
    const now = new Date(
        "2026-12-11T08:15:00+07:00"
    );

    const result = listAvailableTimes(
        sample(),
        now
    );

    // Ngày 10/01/2027 chỉ còn hai mốc nằm trong giới hạn.
    assert.deepEqual(
        result,
        [
            "08:00",
            "08:15",
        ]
    );
});


// Kiểm tra 8: Không có nhân viên hoặc không đủ thời lượng.
test("Trả danh sách rỗng khi không đủ ca", () => {
    // Không có nhân viên làm việc.
    assert.deepEqual(
        listAvailableTimes(
            sample([], []),
            at("07:00")
        ),
        []
    );

    // Ca làm 240 phút nhưng dịch vụ cần 255 phút.
    assert.deepEqual(
        listAvailableTimes(
            sample([], [2], 255),
            at("07:00")
        ),
        []
    );
});


// Kiểm tra 9: Dữ liệu thời lượng hoặc khung giờ bị sai.
test("Chặn sai thời lượng và sai mốc giữ chỗ", () => {
    // Thời lượng không chia hết cho 15 phút.
    assert.throws(
        () => listAvailableTimes(
            sample([], [2], 20),
            at("07:00")
        ),
        RangeError
    );

    // Khung giờ được lưu không đúng quy tắc.
    assert.throws(
        () => indexBusySlots(
            [
                slot(2, "09:10"),
            ],
            petId
        ),
        /không hợp lệ/
    );
});


// Kiểm tra 10: Truy vấn đúng ngày và sử dụng chung transaction.
test("Đọc ca và slot đúng ngày Việt Nam trong cùng transaction", async (t) => {
    // Giả lập truy vấn danh sách nhân viên.
    const staff = t.mock.method(
        Employee,
        "findAll",
        async () => [
            employee(2),
        ]
    );

    // Giả lập thú cưng có lịch với nhân viên khác.
    const slots = t.mock.method(
        ReservedSlot,
        "findAll",
        async () => [
            slot(90, "09:00", petId),
        ]
    );

    const tx = {};

    const data = await loadAvailabilityDay(
        {
            workDate,

            requestedEmployeeId: 2,

            appointment: {
                petId,
                totalDuration: 60,
            },
        },
        tx
    );

    const times = listAvailableTimes(
        data,
        at("07:00")
    );

    // Thú cưng bận lúc 09:00.
    assert.equal(
        times.includes("09:00"),
        false
    );

    // Thú cưng bắt đầu rảnh trở lại từ 09:15.
    assert.equal(
        times.includes("09:15"),
        true
    );

    // Chỉ truy vấn nhân viên một lần.
    assert.equal(
        staff.mock.callCount(),
        1
    );

    // Chỉ truy vấn khung giờ một lần.
    assert.equal(
        slots.mock.callCount(),
        1
    );

    const options =
        slots.mock.calls[0].arguments[0];

    // Đảm bảo truy vấn khung giờ dùng đúng transaction.
    assert.equal(
        options.transaction,
        tx
    );

    // Đảm bảo truy vấn nhân viên dùng cùng transaction.
    assert.equal(
        staff.mock.calls[0].arguments[0].transaction,
        tx
    );

    // Đầu ngày 10/01/2027 tại Việt Nam.
    assert.equal(
        options.where.slotTime[Op.gte].toISOString(),
        "2027-01-09T17:00:00.000Z"
    );

    // Đầu ngày 11/01/2027 tại Việt Nam.
    assert.equal(
        options.where.slotTime[Op.lt].toISOString(),
        "2027-01-10T17:00:00.000Z"
    );

    // Kiểm tra đúng điều kiện OR giữa Pet và Employee.
    assert.deepEqual(
        options.where[Op.or],
        [
            {
                petId: 25,
            },
            {
                employeeId: {
                    [Op.in]: [2],
                },
            },
        ]
    );
});


// Kiểm tra 11: Bỏ qua truy vấn slot khi không có nhân viên.
test("Không có ca thì bỏ qua truy vấn slot", async (t) => {
    // Không có nhân viên phù hợp trong ngày.
    t.mock.method(
        Employee,
        "findAll",
        async () => []
    );

    const slots = t.mock.method(
        ReservedSlot,
        "findAll",
        async () => []
    );

    const data = await loadAvailabilityDay(
        {
            workDate,

            requestedEmployeeId: 7,

            appointment: {
                petId,
                totalDuration: 60,
            },
        },
        {}
    );

    // Danh sách giờ trống phải rỗng.
    assert.deepEqual(
        listAvailableTimes(
            data,
            at("07:00")
        ),
        []
    );

    // Không cần truy vấn khung giờ đã giữ.
    assert.equal(
        slots.mock.callCount(),
        0
    );
});