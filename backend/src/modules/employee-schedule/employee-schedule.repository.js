import {
    Op
} from "sequelize";

import {
    EMPLOYEE_STATUSES
} from "../../constants/employee.constant.js";

import {
    Employee,
    EmployeeSchedule,
    Shift,
    Appointment
} from "../../models/index.js";

// Tìm và khóa bản ghi nhân viên trước khi thực hiện phân ca
export function lockEmployee(employeeId, transaction) {
    return Employee.findByPk(employeeId, {
        attributes: [
            "id",
            "status",
            "hireDate",
        ],

        transaction,

        lock: transaction.LOCK.UPDATE
    });
}

// Lấy toàn bộ lịch phân ca của nhân viên trong một ngày
export function findDaySchedules(
    employeeId,
    workDate,
    transaction
) {
    return EmployeeSchedule.findAll({
        attributes: [
            "id",
            "employeeId",
            "shiftId",
            "workDate",
            "status"
        ],

        where: {
            employeeId,
            workDate
        },

        include: [
            {
                model: Shift,

                as: "shift",

                attributes: [
                    "id",
                    "startTime",
                    "endTime"
                ],

                required: false,

                // Đọc thời gian của những phân công cũ
                // Kể cả khi ca mẫu đã ngừng hoặc bị xóa mềm
                paranoid: false
            }
        ],

        transaction
    });
}

// Tạo mới lịch phân ca cho nhân viên
export function insertSchedule(data, transaction) {
    return EmployeeSchedule.create(data, {
        fields: [
            "employeeId",
            "shiftId",
            "workDate",
            "status",
            "note"
        ],

        transaction
    });
}

// Xây dựng điều kiện lọc lịch làm việc theo ngày và trạng thái
function buildScheduleWhere({
    fromDate,
    toDate,
    status
}) {
    const where = {};

    // Lọc theo trạng thái phân ca
    if (status) {
        where.status = status;
    }

    // Lọc theo khoảng ngày làm việc
    if (fromDate || toDate) {
        where.workDate = {};

        // Lấy các lịch từ ngày bắt đầu
        if (fromDate) {
            where.workDate[Op.gte] = fromDate;
        }

        // Lấy các lịch đến hết ngày kết thúc
        if (toDate) {
            where.workDate[Op.lte] = toDate;
        }
    }

    return where;
}

// Thiết lập thông tin ca làm việc, thứ tự sắp xếp và phân trang
function scheduleOptions(
    { limit, offset },
    transaction
) {
    return {
        include: [
            {
                model: Shift,

                as: "shift",

                attributes: [
                    "id",
                    "name",
                    "startTime",
                    "endTime"
                ],

                required: false,

                // Giữ thông tin ca đã phân khi mẫu bị xóa mềm
                paranoid: false
            }
        ],

        // Sắp xếp theo ngày, giờ bắt đầu và ID phân ca
        order: [
            ["workDate", "ASC"],

            [
                {
                    model: Shift,
                    as: "shift"
                },
                "startTime",
                "ASC"
            ],

            ["id", "ASC"]
        ],

        limit,
        offset,
        transaction
    };
}

// Lấy danh sách lịch phân ca dành cho quản trị viên
export function findEmployeeSchedules(
    query,
    page,
    transaction
) {
    // Xây dựng điều kiện lọc dùng chung
    const where = buildScheduleWhere(query);

    // Lọc theo nhân viên
    if (query.employeeId !== undefined) {
        where.employeeId = query.employeeId;
    }

    // Lọc theo ca làm việc
    if (query.shiftId !== undefined) {
        where.shiftId = query.shiftId;
    }

    // Lấy cấu hình truy vấn dùng chung
    const options = scheduleOptions(
        page,
        transaction
    );

    // Bổ sung thông tin nhân viên cho quản trị viên
    options.include.push({
        model: Employee,

        as: "employee",

        attributes: [
            "id",
            "employeeCode",
            "fullName"
        ],

        required: false
    });

    // Truy vấn danh sách và tổng số bản ghi
    return EmployeeSchedule.findAndCountAll({
        ...options,

        where,

        attributes: [
            "id",
            "employeeId",
            "shiftId",
            "workDate",
            "status",
            "note",
            "createdAt",
            "updatedAt"
        ]
    });
}

// Lấy lịch làm việc của nhân viên đang đăng nhập
export function findMySchedules(
    userId,
    query,
    page,
    transaction
) {
    // Lấy cấu hình truy vấn dùng chung
    const options = scheduleOptions(
        page,
        transaction
    );

    // Giới hạn dữ liệu theo tài khoản nhân viên đã xác thực
    options.include.push({
        model: Employee,

        as: "employee",

        // Không trả thông tin hồ sơ nhân viên
        attributes: [],

        required: true,

        where: {
            userId,

            status: EMPLOYEE_STATUSES.ACTIVE
        }
    });

    // Chỉ truy vấn các trường được phép hiển thị
    return EmployeeSchedule.findAndCountAll({
        ...options,

        where: buildScheduleWhere(query),

        attributes: [
            "id",
            "workDate",
            "status"
        ]
    });
}

// Tìm bản ghi phân ca theo ID
// Cho phép khóa bản ghi khi thực hiện cập nhật
export function findSchedule(
    id,
    transaction,
    forUpdate = false
) {
    return EmployeeSchedule.findByPk(id, {
        transaction,

        lock: forUpdate
            ? transaction.LOCK.UPDATE
            : false
    });
}

// Khóa ca mẫu hiện tại và ca mẫu mới trước khi thay đổi phân công
export async function lockScheduleShifts(
    oldId,
    newId,
    transaction
) {
    // Loại bỏ ID trùng khi chỉ thay đổi trạng thái
    const ids = [
        ...new Set([oldId, newId])
    ];

    const shifts = new Map();

    // Khóa theo ID tăng dần để hạn chế deadlock
    ids.sort((a, b) => a - b);

    for (const id of ids) {
        const shift = await Shift.findByPk(id, {
            attributes: [
                "id",
                "startTime",
                "endTime",
                "status",
                "deletedAt"
            ],

            // Đọc được ca cũ kể cả khi đã bị xóa mềm
            paranoid: false,

            transaction,

            lock: transaction.LOCK.UPDATE
        });

        shifts.set(id, shift);
    }

    return {
        current: shifts.get(oldId),
        target: shifts.get(newId)
    };
}

// Tìm và khóa các lịch hẹn có thời gian giao với ca hiện tại
export function findOverlappingAppointments(
    employeeId,
    start,
    end,
    transaction
) {
    return Appointment.findAll({
        attributes: [
            "id",
            "employeeId",
            "startTime",
            "endTime",
            "status"
        ],

        where: {
            employeeId,

            // Lịch hẹn bắt đầu trước thời điểm kết thúc ca
            startTime: {
                [Op.lt]: end
            },

            // Lịch hẹn kết thúc sau thời điểm bắt đầu ca
            endTime: {
                [Op.gt]: start
            }
        },

        transaction,

        lock: transaction.LOCK.UPDATE
    });
}

// Cập nhật thông tin trên bản ghi phân ca đã được khóa
export function saveSchedule(
    row,
    changes,
    transaction
) {
    return row.update(changes, {
        transaction
    });
}