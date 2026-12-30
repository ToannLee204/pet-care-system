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
    ],
        // Không cho phép phân ca trước ngày vào làm.
    BEFORE_HIRE_DATE: [
        409,
        "Không thể phân ca trước ngày vào làm của nhân viên.",
    ],

    // Không cho phép phân ca đã bắt đầu hoặc kết thúc.
    SHIFT_ALREADY_STARTED: [
        409,
        "Không thể phân công ca làm việc đã bắt đầu hoặc đã kết thúc.",
    ],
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

// Ghép ngày làm việc và giờ ca theo múi giờ Việt Nam
function scheduleTime(date, time) {
    return new Date(
        date + "T" + time + "+07:00"
    );
}

// Khóa các bản ghi liên quan trước khi cập nhật phân ca
async function lockAssignment(
    id,
    shiftId,
    transaction
) {
    // Đọc thông tin ban đầu để xác định nhân viên và ca cần khóa
    const before = await scheduleRepository.findSchedule(
        id,
        transaction
    );

    if (!before) {
        checkIssue("SCHEDULE_NOT_FOUND");
    }

    // Khóa nhân viên trước khi khóa ca mẫu
    const employee = await scheduleRepository.lockEmployee(
        before.employeeId,
        transaction
    );

    if (!employee) {
        checkIssue("EMPLOYEE_NOT_FOUND");
    }

    // Khóa ca hiện tại và ca mới theo thứ tự ID
    const {
        current,
        target
    } = await scheduleRepository.lockScheduleShifts(
        before.shiftId,
        shiftId ?? before.shiftId,
        transaction
    );

    // Kiểm tra thông tin ca mẫu
    if (!current || !target) {
        checkIssue("SHIFT_NOT_FOUND");
    }

    // Khóa và đọc lại bản ghi phân ca mới nhất
    const row = await scheduleRepository.findSchedule(
        id,
        transaction,
        true
    );

    if (!row) {
        checkIssue("SCHEDULE_NOT_FOUND");
    }

    // Kiểm tra dữ liệu có bị thay đổi trong lúc chờ khóa hay không
    if (
        row.employeeId !== before.employeeId ||
        row.workDate !== before.workDate ||
        row.shiftId !== before.shiftId ||
        row.status !== before.status ||
        row.note !== before.note
    ) {
        throw new AppError(
            "Phân công vừa thay đổi. Hãy tải lại lịch.",
            HTTP_STATUS.CONFLICT
        );
    }

    return {
        row,
        employee,
        current,
        target
    };
}

// Kiểm tra lịch hẹn bị ảnh hưởng khi nghỉ ca hoặc đổi ca
async function protectAppointments(
    row,
    current,
    next,
    transaction
) {
    // Xác định thời điểm bắt đầu ca hiện tại
    const start = scheduleTime(
        row.workDate,
        current.startTime
    );

    // Xác định thời điểm kết thúc ca hiện tại
    const end = scheduleTime(
        row.workDate,
        current.endTime
    );

    // Tìm các lịch hẹn giao với thời gian làm việc của nhân viên
    const appointments =
        await scheduleRepository.findOverlappingAppointments(
            row.employeeId,
            start,
            end,
            transaction
        );

    // Chuẩn bị thông tin phân ca cho bộ quy tắc nghiệp vụ
    const schedule = {
        employeeId: row.employeeId,
        workDate: row.workDate,
        shiftId: row.shiftId,
        status: row.status,
        shift: current
    };

    // Tái sử dụng hàm kiểm tra lịch hẹn đã xây dựng ở bước 13.1
    const affectedId = rules.findAffectedAppointmentId(
        schedule,
        next,
        appointments
    );

    // Từ chối thay đổi nếu làm gián đoạn lịch hẹn
    if (affectedId !== null) {
        throw new AppError(
            `Lịch hẹn ${affectedId} bị ảnh hưởng. Cần bố trí người thay trước.`,
            HTTP_STATUS.CONFLICT
        );
    }
}

// Cập nhật trạng thái hoặc thay đổi ca làm việc của nhân viên
export async function patchEmployeeSchedule(id, body) {
    const {
        WORKING,
        OFF
    } = EMPLOYEE_SCHEDULE_STATUSES;

    // Thiết lập mức cô lập giao dịch
    const options = {
        isolationLevel:
            Transaction.ISOLATION_LEVELS.READ_COMMITTED
    };

    try {
        // Thực hiện toàn bộ quá trình cập nhật trong một transaction
        return await sequelize.transaction(
            options,
            async (transaction) => {
                // Khóa các bản ghi liên quan
                const {
                    row,
                    employee,
                    current,
                    target
                } = await lockAssignment(
                    id,
                    body.shiftId,
                    transaction
                );

                // Không cho phép đổi ca khi phân công đang nghỉ
                if (
                    body.shiftId !== undefined &&
                    row.status === OFF
                ) {
                    throw new AppError(
                        "Không thể đổi ca đang nghỉ.",
                        HTTP_STATUS.CONFLICT
                    );
                }

                // Xác định trạng thái sau khi cập nhật
                const status = body.status ?? row.status;

                // Kiểm tra trạng thái hoặc ca làm việc có thay đổi
                const changed =
                    status !== row.status ||
                    target.id !== row.shiftId;

                // Giữ ghi chú cũ khi client không gửi trường note
                const note = body.note === undefined
                    ? row.note
                    : body.note;

                // Không cập nhật database nếu dữ liệu không thay đổi
                if (!changed && note === row.note) {
                    return toScheduleData(row);
                }

                // Kiểm tra thời gian ca hiện tại hợp lệ
                if (!rules.isValidShiftRange(current)) {
                    checkIssue("INVALID_SHIFT_TIME");
                }

                // Kiểm tra điều kiện khi bật lại hoặc đổi ca
                if (changed && status === WORKING) {
                    // Lấy toàn bộ lịch làm việc trong ngày
                    const schedules =
                        await scheduleRepository.findDaySchedules(
                            row.employeeId,
                            row.workDate,
                            transaction
                        );

                    // Kiểm tra trạng thái nhân viên, ca mẫu và trùng giờ
                    // Loại chính bản ghi đang được cập nhật
                    const issue = rules.assignmentIssue({
                        employee,

                        shift: target,

                        workDate: row.workDate,

                        schedules,

                        currentId: row.id
                    });

                    checkIssue(issue);
                }

                // Kiểm tra lịch hẹn khi cho nghỉ hoặc thay đổi ca
                if (changed && row.status === WORKING) {
                    await protectAppointments(
                        row,
                        current,
                        status === OFF ? null : target,
                        transaction
                    );
                }

                // Xác định thời điểm hiện tại
                const now = Date.now();

                // Xác định thời gian bắt đầu của ca cũ
                const currentStart = scheduleTime(
                    row.workDate,
                    current.startTime
                );

                // Xác định thời gian bắt đầu của ca mới
                const targetStart = scheduleTime(
                    row.workDate,
                    target.startTime
                );

                // Bảo vệ lịch sử và các phân công đã bắt đầu
                if (
                    currentStart.getTime() <= now ||
                    targetStart.getTime() <= now
                ) {
                    throw new AppError(
                        "Chỉ được sửa phân công chưa bắt đầu.",
                        HTTP_STATUS.CONFLICT
                    );
                }

                // Lưu thông tin phân ca sau khi kiểm tra thành công
                const saved =
                    await scheduleRepository.saveSchedule(
                        row,
                        {
                            status,

                            shiftId: target.id,

                            note
                        },
                        transaction
                    );

                // Chuẩn hóa dữ liệu trả về
                return toScheduleData(saved);
            }
        );

    } catch (error) {
        // Xử lý trường hợp vi phạm khóa duy nhất của database
        if (error instanceof UniqueConstraintError) {
            checkIssue("DUPLICATE_SCHEDULE");
        }

        // Chuyển các lỗi khác đến middleware xử lý lỗi chung
        throw error;
    }
}