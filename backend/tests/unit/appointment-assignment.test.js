import test from "node:test";

import assert from "node:assert/strict";

import {
    Employee,
    ReservedSlot,
    sequelize,
} from "../../src/models/index.js";

import {
    pickLeastLoadedEmployee,
    selectAppointmentEmployee,
} from "../../src/modules/appointment/appointment-assignment.service.js";


// Ngày làm việc cố định phục vụ kiểm thử.
const workDate = "2027-01-10";


// Dữ liệu đặt lịch mẫu.
const input = {
    workDate,

    time: "09:00",

    appointment: {
        petId: 25,
        totalDuration: 60,
    },
};


// Tạo dữ liệu tổng hợp khối lượng công việc.
function load(
    employeeId,
    totalMinutes,
    appointmentCount
) {
    return {
        employeeId,
        totalMinutes,
        appointmentCount,
    };
}


// Tạo dữ liệu nhân viên làm ca từ 08:00 đến 12:00.
function employee(id) {
    return {
        id,

        schedules: [
            {
                id,

                employeeId: id,

                workDate,

                shiftId: 1,

                status: "WORKING",

                shift: {
                    id: 1,
                    startTime: "08:00",
                    endTime: "12:00",
                },
            },
        ],
    };
}


// Tạo khung giờ bận nằm giữa thời gian đặt lịch.
function slot(
    employeeId,
    petId
) {
    return {
        employeeId,

        petId,

        slotTime: new Date(
            workDate + "T09:30:00+07:00"
        ),
    };
}


// Giả lập các truy vấn để không đọc hoặc ghi Database thật.
function mockQueries(
    t,
    ids,
    slots = [],
    rows = []
) {
    // Giả lập danh sách nhân viên và ca làm việc.
    t.mock.method(
        Employee,
        "findAll",
        async () => ids.map(employee)
    );

    // Giả lập các khung giờ đã được giữ.
    t.mock.method(
        ReservedSlot,
        "findAll",
        async () => slots
    );

    // Giả lập truy vấn tổng hợp khối lượng công việc.
    return t.mock.method(
        sequelize,
        "query",
        async () => rows
    );
}


// Kiểm tra 1: Ưu tiên tổng thời lượng thấp nhất.
test("90 phút được ưu tiên hơn 120 phút", () => {
    const rows = [
        load(2, "120", "1"),
        load(7, "90", "3"),
    ];

    const result = pickLeastLoadedEmployee(
        [2, 7],
        rows
    );

    assert.equal(
        result,
        7
    );
});


// Kiểm tra 2: Bằng tổng thời lượng thì ưu tiên ít lịch hơn.
test("Bằng phút, khác số lịch", () => {
    const rows = [
        load(2, 120, 3),
        load(7, 120, 2),
    ];

    const result = pickLeastLoadedEmployee(
        [2, 7],
        rows
    );

    assert.equal(
        result,
        7
    );
});


// Kiểm tra 3: Bằng thời lượng và số lịch thì chọn ID nhỏ nhất.
test("Bằng cả phút và số lịch thì chọn ID nhỏ nhất", () => {
    const rows = [
        load(7, 90, 2),
        load(2, 90, 2),
    ];

    // Thứ tự đầu vào không được làm thay đổi kết quả.
    assert.equal(
        pickLeastLoadedEmployee(
            [7, 2],
            rows
        ),
        2
    );

    assert.equal(
        pickLeastLoadedEmployee(
            [2, 7],
            rows
        ),
        2
    );
});


// Kiểm tra 4: Nhân viên chưa có lịch trong ngày.
test("Nhân viên chưa có lịch", () => {
    // Nhân viên số 7 chưa nhận lịch.
    assert.equal(
        pickLeastLoadedEmployee(
            [2, 7],
            [
                load(2, 30, 1),
            ]
        ),
        7
    );

    // Cả hai nhân viên đều chưa có lịch.
    assert.equal(
        pickLeastLoadedEmployee(
            [7, 2],
            []
        ),
        2
    );

    // Không có nhân viên đủ điều kiện.
    assert.equal(
        pickLeastLoadedEmployee(
            [],
            []
        ),
        null
    );
});


// Kiểm tra 5: Khách hàng chỉ định nhân viên còn trống.
test("Giữ đúng người khách chỉ định", async (t) => {
    const query = mockQueries(
        t,
        [7]
    );

    const id = await selectAppointmentEmployee(
        {
            ...input,
            requestedEmployeeId: 7,
        },
        {}
    );

    assert.equal(
        id,
        7
    );

    // Không cần truy vấn tổng khối lượng công việc.
    assert.equal(
        query.mock.callCount(),
        0
    );
});


// Kiểm tra 6: Người được chỉ định đã bận.
test("Người được chỉ định đã bận", async (t) => {
    const query = mockQueries(
        t,
        [2, 7],
        [
            slot(7, 99),
        ]
    );

    const id = await selectAppointmentEmployee(
        {
            ...input,
            requestedEmployeeId: 7,
        },
        {}
    );

    // Không được tự động đổi sang nhân viên số 2.
    assert.equal(
        id,
        null
    );

    assert.equal(
        query.mock.callCount(),
        0
    );
});


// Kiểm tra 7: Chỉ còn một nhân viên rảnh.
test("Chỉ còn một người rảnh", async (t) => {
    const query = mockQueries(
        t,
        [2, 7],
        [
            slot(2, 99),
        ]
    );

    const id = await selectAppointmentEmployee(
        input,
        {}
    );

    assert.equal(
        id,
        7
    );

    // Chỉ còn một người nên không cần so sánh khối lượng.
    assert.equal(
        query.mock.callCount(),
        0
    );
});


// Kiểm tra 8: Thú cưng đã có lịch với nhân viên khác.
test("Thú cưng bận thì không phân công", async (t) => {
    const query = mockQueries(
        t,
        [2, 7],
        [
            slot(90, 25),
        ]
    );

    const id = await selectAppointmentEmployee(
        input,
        {}
    );

    assert.equal(
        id,
        null
    );

    assert.equal(
        query.mock.callCount(),
        0
    );
});


// Kiểm tra 9: Truy vấn đúng nhân viên, ngày và transaction.
test("Chỉ tổng hợp một lần cho đúng nhân viên", async (t) => {
    const tx = {};

    const query = mockQueries(
        t,

        // Ba nhân viên có ca làm việc.
        [2, 7, 9],

        // Nhân viên số 9 bị trùng lịch.
        [
            slot(9, 99),
        ],

        // Kết quả tổng hợp của hai nhân viên còn lại.
        [
            load(2, "120", "2"),
            load(7, "90", "2"),
        ]
    );

    const id = await selectAppointmentEmployee(
        input,
        tx
    );

    // Nhân viên số 7 có tổng thời lượng thấp nhất.
    assert.equal(
        id,
        7
    );

    // Chỉ được truy vấn tổng hợp một lần.
    assert.equal(
        query.mock.callCount(),
        1
    );

    const options =
        query.mock.calls[0].arguments[1];

    const values = options.replacements;

    // Kiểm tra sử dụng chung transaction.
    assert.equal(
        options.transaction,
        tx
    );

    // Nhân viên số 9 đã bị loại do trùng lịch.
    assert.deepEqual(
        values.employeeIds,
        [2, 7]
    );

    // Đầu ngày theo múi giờ Việt Nam.
    assert.equal(
        values.from.toISOString(),
        "2027-01-09T17:00:00.000Z"
    );

    // Đầu ngày tiếp theo theo múi giờ Việt Nam.
    assert.equal(
        values.to.toISOString(),
        "2027-01-10T17:00:00.000Z"
    );

    // Kiểm tra các trạng thái được tính vào khối lượng công việc.
    assert.deepEqual(
        new Set(values.statuses),

        new Set([
            "PENDING",
            "CONFIRMED",
            "CHECKED_IN",
            "IN_PROGRESS",
            "READY_FOR_PICKUP",
            "COMPLETED",
        ])
    );
});


// Kiểm tra 10: Từ chối dữ liệu tổng hợp không hợp lệ.
test("Từ chối dữ liệu tổng hợp lỗi", () => {
    assert.throws(
        () => pickLeastLoadedEmployee(
            [2, 7],
            [
                load(2, "abc", 1),
            ]
        ),
        /không hợp lệ/
    );
});