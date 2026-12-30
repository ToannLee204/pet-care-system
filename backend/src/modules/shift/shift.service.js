import {
    UniqueConstraintError,
    Transaction
} from "sequelize";

import {
    sequelize
} from "../../models/index.js";

import {
    SLOT_MINUTES
} from "../../constants/service-price.constant.js";

import {
    createScheduleRules
} from "../employee-schedule/employee-schedule.rules.js";

import {
    AppError
} from "../../errors/app.error.js";

import {
    HTTP_STATUS
} from "../../constants/http-status.constant.js";

import {
    SHIFT_STATUSES
} from "../../constants/shift.constant.js";

import {
    getPaginationOptions,
    buildPagination
} from "../../utils/pagination.util.js";

import * as shiftRepository from "./shift.repository.js";

// Khởi tạo bộ quy tắc xử lý thời gian và phân ca
const rules = createScheduleRules(SLOT_MINUTES);

// Chuẩn hóa dữ liệu ca làm việc trước khi trả về cho client
function toShiftData(shift) {
    return {
        id: shift.id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        description: shift.description,
        status: shift.status,
        createdAt: shift.createdAt,
        updatedAt: shift.updatedAt
    };
}

// Tạo mới ca làm việc
export async function createShift({
    name,
    startTime,
    endTime,
    description
}) {
    try {
        // Tạo ca làm việc với trạng thái mặc định đang hoạt động
        const shift = await shiftRepository.createShift({
            name,
            startTime,
            endTime,
            description: description ?? null,
            status: SHIFT_STATUSES.ACTIVE
        });

        return toShiftData(shift);

    } catch (error) {
        // Xử lý trường hợp tên ca làm việc đã tồn tại
        // Bao gồm cả trường hợp nhiều yêu cầu tạo đồng thời
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Tên ca làm việc đã được sử dụng.",
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển các lỗi khác đến middleware xử lý lỗi chung
        throw error;
    }
}

// Lấy danh sách ca làm việc có tìm kiếm và phân trang
export async function getShifts(query) {
    // Tính toán giới hạn và vị trí bắt đầu lấy dữ liệu
    const {
        limit,
        offset
    } = getPaginationOptions(query);

    // Truy vấn danh sách ca làm việc
    const {
        rows,
        count
    } = await shiftRepository.findShifts({
        search: query.search,
        status: query.status,
        limit,
        offset
    });

    // Trả về dữ liệu và thông tin phân trang
    return {
        data: rows.map(toShiftData),
        pagination: buildPagination(query, count)
    };
}

// Lấy thông tin chi tiết ca làm việc theo ID
export async function getShiftById(id) {
    // Tìm ca làm việc
    const shift = await shiftRepository.findShiftById(id);

    // Kiểm tra ca làm việc có tồn tại hay không
    if (!shift) {
        throw new AppError(
            "Không tìm thấy ca làm việc.",
            HTTP_STATUS.NOT_FOUND
        );
    }

    return toShiftData(shift);
}

// Kiểm tra ảnh hưởng của việc thay đổi thời gian ca làm việc
async function checkTimeChange(
    shift,
    next,
    locked,
    transaction
) {
    // Đọc lại danh sách phân ca sau khi đã khóa ca mẫu
    const uses = await shiftRepository.findShiftUses(
        shift.id,
        transaction
    );

    // Ca chưa từng được phân công thì có thể thay đổi giờ
    if (!uses.length) {
        return;
    }

    // Xác định mốc bắt đầu sớm nhất giữa giờ cũ và giờ mới
    const firstStart = next.startTime < shift.startTime
        ? next.startTime
        : shift.startTime;

    for (const { employeeId, firstDate } of uses) {
        // Kiểm tra có nhân viên mới được phân ca trong lúc cập nhật
        if (!locked.has(employeeId)) {
            throw new AppError(
                "Phân ca vừa thay đổi. Vui lòng thử lại.",
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển ngày và giờ bắt đầu về thời điểm theo giờ Việt Nam
        const startDateTime = Date.parse(
            firstDate + "T" + firstStart + "+07:00"
        );

        // Bảo vệ lịch sử phân ca và những ca đã bắt đầu
        if (startDateTime <= Date.now()) {
            throw new AppError(
                "Mẫu có ca đã bắt đầu hoặc giờ mới đã qua. Hãy tạo mẫu mới.",
                HTTP_STATUS.CONFLICT
            );
        }
    }

    // Kiểm tra thời gian mới có gây trùng ca hay không
    const overlap = await shiftRepository.findOverlap(
        shift.id,
        next,
        transaction
    );

    if (overlap) {
        throw new AppError(
            `Nhân viên ${overlap.employeeId} bị trùng với ca ${overlap.otherShiftId}.`,
            HTTP_STATUS.CONFLICT
        );
    }

    // Lấy các lịch hẹn nằm trong khoảng thời gian của ca hiện tại
    const items = await shiftRepository.findShiftAppointments(
        shift,
        transaction
    );

    for (const item of items) {
        // Chuẩn bị thông tin phân ca cho bộ quy tắc bước 13.1
        const schedule = {
            shiftId: shift.id,
            shift,
            employeeId: item.employeeId,
            workDate: item.workDate,
            status: "WORKING"
        };

        // Kiểm tra lịch hẹn có bị gián đoạn khi thay đổi giờ
        const id = rules.findAffectedAppointmentId(
            schedule,
            next,
            [item]
        );

        if (id !== null) {
            throw new AppError(
                `Lịch hẹn ${id} bị ảnh hưởng. Cần bố trí người thay trước.`,
                HTTP_STATUS.CONFLICT
            );
        }
    }
}

// Xử lý cập nhật thông tin và trạng thái ca trong cùng một giao dịch
async function patchShift(id, changes) {
    // Kiểm tra yêu cầu có cập nhật thời gian hay không
    const hasTime =
        changes.startTime !== undefined ||
        changes.endTime !== undefined;

    // Thiết lập mức cô lập giao dịch
    const options = {
        isolationLevel:
            Transaction.ISOLATION_LEVELS.READ_COMMITTED
    };

    try {
        // Thực hiện toàn bộ quá trình cập nhật trong transaction
        return await sequelize.transaction(
            options,
            async (transaction) => {
                // Khóa nhân viên trước khi khóa ca mẫu
                const locked = hasTime
                    ? await shiftRepository.lockShiftEmployees(
                        id,
                        transaction
                    )
                    : null;

                // Tìm và khóa bản ghi ca làm việc
                const shift = await shiftRepository.findShiftForUpdate(
                    id,
                    transaction
                );

                // Kiểm tra ca làm việc tồn tại
                if (!shift) {
                    throw new AppError(
                        "Không tìm thấy ca làm việc.",
                        HTTP_STATUS.NOT_FOUND
                    );
                }

                // Kiểm tra nghiệp vụ khi cập nhật thời gian
                if (hasTime) {
                    // Ghép dữ liệu mới với dữ liệu hiện tại
                    const next = {
                        startTime:
                            changes.startTime ?? shift.startTime,

                        endTime:
                            changes.endTime ?? shift.endTime
                    };

                    // Kiểm tra lại toàn bộ khoảng thời gian
                    if (!rules.isValidShiftRange(next)) {
                        throw new AppError(
                            "Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày.",
                            HTTP_STATUS.UNPROCESSABLE_ENTITY
                        );
                    }

                    // Chỉ kiểm tra ảnh hưởng khi thời gian thực sự thay đổi
                    const timeChanged =
                        next.startTime !== shift.startTime ||
                        next.endTime !== shift.endTime;

                    if (timeChanged) {
                        await checkTimeChange(
                            shift,
                            next,
                            locked,
                            transaction
                        );
                    }
                }

                // Lưu thông tin ca làm việc
                const saved = await shiftRepository.saveShift(
                    shift,
                    changes,
                    transaction
                );

                // Chuẩn hóa dữ liệu trả về
                return toShiftData(saved);
            }
        );

    } catch (error) {
        // Xử lý trường hợp tên ca bị trùng
        if (error instanceof UniqueConstraintError) {
            throw new AppError(
                "Tên ca làm việc đã được sử dụng.",
                HTTP_STATUS.CONFLICT
            );
        }

        // Chuyển lỗi đến middleware xử lý lỗi chung
        throw error;
    }
}

// Cập nhật thông tin ca làm việc
export function updateShift(id, body) {
    const changes = {};

    // Danh sách các trường được phép cập nhật
    const allowedFields = [
        "name",
        "startTime",
        "endTime",
        "description"
    ];

    // Chỉ lấy những trường thực sự được gửi lên
    for (const key of allowedFields) {
        if (body[key] !== undefined) {
            changes[key] = body[key];
        }
    }

    return patchShift(id, changes);
}

// Thay đổi trạng thái hoạt động của ca làm việc
// Giữ nguyên các lịch phân ca đã tồn tại
export function changeShiftStatus(id, status) {
    return patchShift(id, {
        status
    });
}