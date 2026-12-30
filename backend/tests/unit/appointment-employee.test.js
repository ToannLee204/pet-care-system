import test from "node:test";

import assert from "node:assert/strict";

import { Op } from "sequelize";

import {
    Employee,
} from "../../src/models/index.js";

import {
    loadEmployeeDay,
    getCoveringEmployeeIds,
} from "../../src/modules/appointment/appointment-employee.service.js";


// Ngày làm việc cố định phục vụ kiểm thử.
const workDate = "2027-01-10";


// Tạo dữ liệu phân công có cấu trúc giống kết quả Sequelize.
function row(
    id,
    employeeId,
    startTime,
    endTime,
    status = "WORKING"
) {
    return {
        id,

        employeeId,

        workDate,

        status,

        shiftId: id,

        shift: {
            id,
            startTime,
            endTime,
        },
    };
}


// Dữ liệu ca sáng của nhân viên số 2.
const morning = row(
    1,
    2,
    "08:00:00",
    "12:00:00"
);


// Dữ liệu ca chiều của nhân viên số 2.
const afternoon = row(
    2,
    2,
    "12:00",
    "16:00"
);


// Tạo dữ liệu lịch làm việc trong ngày cho nhân viên số 2.
function dayOf(...schedules) {
    return {
        workDate,

        employees: [
            {
                id: 2,
                schedules,
            },
        ],
    };
}


// Kiểm tra 1: Thời gian kết thúc trùng với giờ kết thúc ca.
test("Kiểm tra biên cuối ca", () => {
    const day = dayOf(morning);

    // 10:45 + 75 phút = 12:00.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "10:45",
            5
        ),
        [2]
    );

    // 11:00 + 75 phút = 12:15.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "11:00",
            5
        ),
        []
    );
});


// Kiểm tra 2: Hai ca liền nhau của cùng nhân viên.
test("Ghép hai ca liền nhau của cùng nhân viên", () => {
    // Cố ý đảo thứ tự ca để kiểm tra khả năng sắp xếp.
    const day = dayOf(
        afternoon,
        morning
    );

    // 11:30 đến 12:30 đi qua hai ca liên tiếp.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "11:30",
            4
        ),
        [2]
    );
});


// Kiểm tra 3: Hai ca có khoảng nghỉ 15 phút.
test("Không ghép qua khoảng nghỉ", () => {
    const day = dayOf(
        morning,

        row(
            3,
            2,
            "12:15",
            "16:00"
        )
    );

    // Ca sáng kết thúc 12:00 nhưng ca sau bắt đầu 12:15.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "11:30",
            4
        ),
        []
    );
});


// Kiểm tra 4: Không ghép ca của hai nhân viên khác nhau.
test("Không ghép ca của hai người", () => {
    const day = dayOf(morning);

    // Nhân viên số 7 chỉ làm ca chiều.
    day.employees.push({
        id: 7,

        schedules: [
            row(
                4,
                7,
                "12:00",
                "16:00"
            ),
        ],
    });

    // Không người nào đủ thời gian từ 11:30 đến 12:30.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "11:30",
            4
        ),
        []
    );

    // Nhân viên số 7 đủ thời gian từ 12:00 đến 13:00.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "12:00",
            4
        ),
        [7]
    );
});


// Kiểm tra 5: Không sử dụng ca OFF hoặc ca khác ngày.
test("Bỏ qua OFF và ca khác ngày", () => {
    const off = {
        ...afternoon,
        status: "OFF",
    };

    const tomorrow = {
        ...afternoon,
        workDate: "2027-01-11",
    };

    for (const other of [off, tomorrow]) {
        const day = dayOf(
            morning,
            other
        );

        assert.deepEqual(
            getCoveringEmployeeIds(
                day,
                "11:30",
                4
            ),
            []
        );
    }
});


// Kiểm tra 6: Nhiều nhân viên cùng đủ thời gian.
test("Nhiều người cùng đủ thời gian", () => {
    const day = dayOf(morning);

    day.employees.push({
        id: 7,

        schedules: [
            row(
                5,
                7,
                "09:00",
                "11:00"
            ),
        ],
    });

    // Cả hai nhân viên đều làm được từ 09:00 đến 10:15.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "09:00",
            5
        ),
        [2, 7]
    );
});


// Kiểm tra 7: Điều kiện truy vấn nhân viên và phân ca.
test("Lọc ACTIVE, ngày vào làm, WORKING và người được chỉ định", async (t) => {
    // Giả lập truy vấn Employee.findAll.
    const query = t.mock.method(
        Employee,
        "findAll",
        async () => []
    );

    const transaction = {};

    const day = await loadEmployeeDay(
        {
            workDate,
            requestedEmployeeId: 7,
        },
        transaction
    );

    // Khi người được chỉ định không đủ điều kiện, không tự đổi người.
    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "09:00",
            4
        ),
        []
    );

    assert.deepEqual(
        getCoveringEmployeeIds(
            day,
            "10:00",
            4
        ),
        []
    );

    // Kiểm tra chỉ truy vấn Database một lần.
    assert.equal(
        query.mock.callCount(),
        1
    );

    const options =
        query.mock.calls[0].arguments[0];

    // Kiểm tra sử dụng đúng transaction.
    assert.equal(
        options.transaction,
        transaction
    );

    // Kiểm tra đúng mã nhân viên được chỉ định.
    assert.equal(
        options.where.id,
        7
    );

    // Kiểm tra trạng thái làm việc.
    assert.equal(
        options.where.status,
        "ACTIVE"
    );

    // Kiểm tra điều kiện ngày vào làm.
    assert.equal(
        options.where.hireDate[Op.lte],
        workDate
    );

    // Kiểm tra loại bỏ nhân viên đã xóa mềm.
    assert.equal(
        options.paranoid,
        true
    );

    const schedules = options.include[0];

    // Kiểm tra quan hệ phân ca.
    assert.equal(
        schedules.association,
        "schedules"
    );

    assert.equal(
        schedules.required,
        true
    );

    // Kiểm tra ngày và trạng thái phân công.
    assert.deepEqual(
        schedules.where,
        {
            workDate,
            status: "WORKING",
        }
    );

    const shift = schedules.include[0];

    // Kiểm tra quan hệ mẫu ca.
    assert.equal(
        shift.association,
        "shift"
    );

    // Không lấy mẫu ca đã xóa mềm.
    assert.equal(
        shift.paranoid,
        true
    );

    // Không loại phân công cũ chỉ vì mẫu ca đã INACTIVE.
    assert.equal(
        shift.where,
        undefined
    );
});


// Kiểm tra 8: Khách không chỉ định nhân viên.
test("Để hệ thống tìm nhân viên", async (t) => {
    const query = t.mock.method(
        Employee,
        "findAll",
        async () => []
    );

    await loadEmployeeDay(
        {
            workDate,
        },
        {}
    );

    const options =
        query.mock.calls[0].arguments[0];

    // Không được tự áp đặt một mã nhân viên cụ thể.
    assert.equal(
        Object.hasOwn(
            options.where,
            "id"
        ),
        false
    );
});


// Kiểm tra 9: Từ chối dữ liệu không hợp lệ.
test("Từ chối dữ liệu sai trước khi truy vấn", async (t) => {
    const query = t.mock.method(
        Employee,
        "findAll",
        async () => []
    );

    const invalidIds = [
        0,
        -1,
        "2",
        1.5,
        4294967296,
    ];

    // Không tự chuyển mã nhân viên sai thành tìm tất cả.
    for (const id of invalidIds) {
        await assert.rejects(
            loadEmployeeDay(
                {
                    workDate,
                    requestedEmployeeId: id,
                },
                {}
            ),
            RangeError
        );
    }

    // Ngày không tồn tại.
    await assert.rejects(
        loadEmployeeDay(
            {
                workDate: "2027-02-29",
            },
            {}
        ),
        RangeError
    );

    // Thiếu transaction.
    await assert.rejects(
        loadEmployeeDay(
            {
                workDate,
            },
            null
        ),
        TypeError
    );

    // Transaction đã hoàn thành.
    await assert.rejects(
        loadEmployeeDay(
            {
                workDate,
            },
            {
                finished: "commit",
            }
        ),
        TypeError
    );

    // Giờ bắt đầu không đúng khung 15 phút.
    assert.throws(
        () => getCoveringEmployeeIds(
            dayOf(morning),
            "09:10",
            4
        ),
        RangeError
    );

    // Số khung giờ không hợp lệ.
    assert.throws(
        () => getCoveringEmployeeIds(
            dayOf(morning),
            "09:00",
            0
        ),
        RangeError
    );

    // Không truy vấn Database với dữ liệu không hợp lệ.
    assert.equal(
        query.mock.callCount(),
        0
    );
});