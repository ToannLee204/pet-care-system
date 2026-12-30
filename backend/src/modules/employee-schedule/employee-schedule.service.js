import {
    Transaction,
    UniqueConstraintError
} from "sequelize";

import {
    sequelize
} from "../../models/index.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    SLOT_MINUTES
} from "../../constants/service-price.constant.js";

import {
    EMPLOYEE_SCHEDULE_STATUSES
} from "../../constants/employee-schedule.constant.js";

import {
    findShiftForUpdate
} from "../shift/shift.repository.js";

import {
    createScheduleRules
} from "./employee-schedule.rules.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import * as scheduleRepository
    from "./employee-schedule.repository.js";

// Khởi tạo bộ quy tắc nghiệp vụ phân ca
const rules = createScheduleRules(SLOT_MINUTES);

// Danh sách mã lỗi và thông báo nghiệp vụ phân ca
const issues = {
    EMPLOYEE_NOT_FOUND: [
        HTTP_STATUS.NOT_FOUND,
        "Không tìm thấy nhân viên."
    ],

    SHIFT_NOT_FOUND: [
        HTTP_STATUS.NOT_FOUND,
        "Không tìm thấy ca làm việc."
    ],

    SCHEDULE_NOT_FOUND: [
        HTTP_STATUS.NOT_FOUND,
        "Không tìm thấy phân công."
    ],

    EMPLOYEE_INACTIVE: [
        HTTP_STATUS.CONFLICT,
        "Nhân viên đã ngừng làm việc."
    ],

    SHIFT_INACTIVE: [
        HTTP_STATUS.CONFLICT,
        "Ca mẫu đã ngừng hoạt động."
    ],

    INVALID_SHIFT_TIME: [
        HTTP_STATUS.CONFLICT,
        "Giờ của ca mẫu đang lưu không hợp lệ."
    ],

    DUPLICATE_SCHEDULE: [
        HTTP_STATUS.CONFLICT,
        "Nhân viên đã được phân ca này trong ngày đã chọn."
    ],

    OVERLAPPING_SHIFT: [
        HTTP_STATUS.CONFLICT,
        "Ca mới trùng giờ với ca khác của nhân viên."
    ]
};

// Chuyển mã lỗi từ bộ quy tắc thành lỗi nghiệp vụ của hệ thống
function checkIssue(code) {
    // Không phát hiện lỗi nghiệp vụ
    if (code === null) {
        return;
    }

    const [statusCode, message] = issues[code];

    throw new AppError(
        message,
        statusCode
    );
}

// Chuẩn hóa dữ liệu phân ca trước khi trả về cho client
function toScheduleData(row) {
    return {
        id: row.id,

        employeeId: row.employeeId,

        shiftId: row.shiftId,

        workDate: row.workDate,

        status: row.status,

        note: row.note,

        createdAt: row.createdAt,

        updatedAt: row.updatedAt
    };
}

// Tạo mới lịch phân ca làm việc cho nhân viên
export async function createEmployeeSchedule({
    employeeId,
    shiftId,
    workDate,
    note
}) {
    // Thiết lập mức cô lập giao dịch
    const options = {
        isolationLevel:
            Transaction.ISOLATION_LEVELS.READ_COMMITTED
    };

    try {
        // Thực hiện toàn bộ quá trình phân ca trong một transaction
        return await sequelize.transaction(
            options,
            async (transaction) => {
                // Tìm và khóa nhân viên trước khi phân ca
                const employee =
                    await scheduleRepository.lockEmployee(
                        employeeId,
                        transaction
                    );

                // Kiểm tra nhân viên tồn tại
                if (!employee) {
                    checkIssue("EMPLOYEE_NOT_FOUND");
                }

                // Tìm và khóa ca mẫu cần phân công
                const shift = await findShiftForUpdate(
                    shiftId,
                    transaction
                );

                // Kiểm tra ca mẫu tồn tại
                if (!shift) {
                    checkIssue("SHIFT_NOT_FOUND");
                }

                // Lấy toàn bộ lịch làm việc của nhân viên trong ngày
                const schedules =
                    await scheduleRepository.findDaySchedules(
                        employeeId,
                        workDate,
                        transaction
                    );

                // Kiểm tra trạng thái nhân viên, ca mẫu,
                // phân trùng ca và trùng thời gian làm việc
                const issue = rules.assignmentIssue({
                    employee,
                    shift,
                    workDate,
                    schedules
                });

                // Dừng giao dịch nếu vi phạm quy tắc phân ca
                checkIssue(issue);

                // Tạo mới lịch phân ca cho nhân viên
                const saved =
                    await scheduleRepository.insertSchedule(
                        {
                            employeeId,

                            shiftId,

                            workDate,

                            status:
                                EMPLOYEE_SCHEDULE_STATUSES.WORKING,

                            note: note ?? null
                        },
                        transaction
                    );

                // Trả về thông tin lịch phân ca vừa tạo
                return toScheduleData(saved);
            }
        );

    } catch (error) {
        // Xử lý trường hợp vi phạm khóa duy nhất của database
        if (error instanceof UniqueConstraintError) {
            checkIssue("DUPLICATE_SCHEDULE");
        }

        // Chuyển những lỗi khác đến middleware xử lý lỗi chung
        throw error;
    }
}

// Chuẩn hóa thông tin ca làm việc để hiển thị trong lịch phân ca
function toShiftSummary(shift) {
    // Trường hợp không tìm thấy thông tin ca mẫu
    if (!shift) {
        return null;
    }

    return {
        id: shift.id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime
    };
}

// Chuẩn hóa dữ liệu lịch làm việc dành cho quản trị viên
function toAdminSchedule(row) {
    const employee = row.employee;

    return {
        // Tái sử dụng hàm chuẩn hóa dữ liệu bước 13.5
        ...toScheduleData(row),

        // Thông tin cơ bản của nhân viên
        employee: employee
            ? {
                id: employee.id,
                employeeCode: employee.employeeCode,
                fullName: employee.fullName
            }
            : null,

        // Thông tin ca làm việc
        shift: toShiftSummary(row.shift)
    };
}

// Chuẩn hóa lịch làm việc cá nhân của nhân viên
function toMySchedule(row) {
    return {
        id: row.id,

        workDate: row.workDate,

        status: row.status,

        shift: toShiftSummary(row.shift)
    };
}

// Đảm bảo truy vấn đếm và truy vấn danh sách đọc dữ liệu nhất quán
const readOptions = {
    isolationLevel:
        Transaction.ISOLATION_LEVELS.REPEATABLE_READ
};

// Lấy danh sách lịch phân ca dành cho quản trị viên
export async function getEmployeeSchedules(query) {
    // Tính toán giới hạn và vị trí bắt đầu phân trang
    const page = getPaginationOptions(query);

    // Đọc danh sách và tổng số bản ghi trong cùng một transaction
    const {
        rows,
        count
    } = await sequelize.transaction(
        readOptions,
        (transaction) =>
            scheduleRepository.findEmployeeSchedules(
                query,
                page,
                transaction
            )
    );

    // Chuẩn hóa dữ liệu và thông tin phân trang
    return {
        data: rows.map(toAdminSchedule),

        pagination: buildPagination(
            query,
            count
        )
    };
}

// Lấy lịch làm việc cá nhân theo tài khoản đã xác thực
export async function getMySchedules(userId, query) {
    // Kiểm tra ID tài khoản đăng nhập
    if (
        !Number.isSafeInteger(userId) ||
        userId <= 0
    ) {
        throw new AppError(
            "Thông tin đăng nhập không hợp lệ.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Tính toán thông tin phân trang
    const page = getPaginationOptions(query);

    // Truy vấn lịch làm việc theo đúng tài khoản nhân viên
    const {
        rows,
        count
    } = await sequelize.transaction(
        readOptions,
        (transaction) =>
            scheduleRepository.findMySchedules(
                userId,
                query,
                page,
                transaction
            )
    );

    // Chỉ trả về thông tin lịch làm việc cá nhân
    return {
        data: rows.map(toMySchedule),

        pagination: buildPagination(
            query,
            count
        )
    };
}