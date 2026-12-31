import { Op } from "sequelize";

import {
    Employee,User
} from "../../models/index.js";

import {
    EMPLOYEE_STATUSES,
} from "../../constants/employee.constant.js";

import {
    EMPLOYEE_SCHEDULE_STATUSES,
} from "../../constants/employee-schedule.constant.js";


// Lấy danh sách nhân viên và các ca làm việc trong ngày.
export function findWorkingEmployees(
    workDate,
    requestedEmployeeId,
    transaction
) {
    // Chỉ lấy nhân viên đang hoạt động và đã đến ngày vào làm.
    const where = {
        status: EMPLOYEE_STATUSES.ACTIVE,

        hireDate: {
            [Op.lte]: workDate,
        },
    };

    // Nếu khách hàng chỉ định nhân viên thì chỉ tìm đúng người đó.
    if (requestedEmployeeId !== null) {
        where.id = requestedEmployeeId;
    }

    return Employee.findAll({
        // Chỉ lấy thông tin cần thiết để xét lịch làm việc.
        attributes: [
            "id",
            "userId",
        ],

        where,

        // Loại bỏ nhân viên đã bị xóa mềm.
        paranoid: true,

        include: [
            {
                // Chỉ lấy nhân viên có tài khoản đang hoạt động.
                association: "user",

                required: true,

                paranoid: true,

                attributes: [],

                where: {
                    status: "ACTIVE",
                    role: "STAFF",
                },
            },

            {
                // Lấy các phân công làm việc của nhân viên.
                association: "schedules",

                required: true,

                attributes: [
                    "id",
                    "employeeId",
                    "shiftId",
                    "workDate",
                    "status",
                ],

                // Chỉ lấy phân công đang làm việc trong ngày.
                where: {
                    workDate,
                    status: EMPLOYEE_SCHEDULE_STATUSES.WORKING,
                },

                include: [
                    {
                        // Lấy thông tin giờ bắt đầu và kết thúc ca.
                        association: "shift",

                        required: true,

                        // Loại bỏ mẫu ca đã xóa mềm.
                        paranoid: true,

                        attributes: [
                            "id",
                            "startTime",
                            "endTime",
                        ],
                    },
                ],
            },
        ],

        // Sắp xếp ổn định theo mã định danh nhân viên.
        order: [
            ["id", "ASC"],
        ],

        transaction,
    });
}