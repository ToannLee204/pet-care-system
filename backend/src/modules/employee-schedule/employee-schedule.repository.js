import {
    Employee,
    EmployeeSchedule,
    Shift
} from "../../models/index.js";

// Tìm và khóa bản ghi nhân viên trước khi thực hiện phân ca
export function lockEmployee(employeeId, transaction) {
    return Employee.findByPk(employeeId, {
        attributes: [
            "id",
            "status"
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