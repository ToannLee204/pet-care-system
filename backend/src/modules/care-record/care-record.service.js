import { AppError } from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    ACTIVE_CARE_STATUSES,
} from "../../constants/care.constant.js";

import {
    runChange,
} from "../appointment/appointment-decision.service.js";

import {
    lockAssignedAppointment,
} from "../appointment/appointment-decision.repository.js";

import { Transaction } from "sequelize";

import { sequelize } from "../../models/index.js";

import {
    getPaginationOptions,
    buildPagination,
} from "../../utils/pagination.util.js";

import * as repo from "./care-record.repository.js";

// Kiểm tra quyền và trạng thái lịch hẹn trước khi ghi nhật ký.
export async function requireWritableAppointment(
    user,
    appointmentId,
    transaction
) {
    // Chỉ nhân viên được trực tiếp ghi nhật ký.
    if (!user?.id || user.role !== USER_ROLES.STAFF) {
        throw new AppError(
            "Bạn không có quyền ghi nhật ký chăm sóc.",
            403
        );
    }

    // Khóa lịch hẹn thuộc đúng nhân viên đang đăng nhập.
    const appointment = await lockAssignedAppointment(
        appointmentId,
        user.id,
        transaction
    );

    if (!appointment) {
        throw new AppError(
            "Không tìm thấy lịch hẹn phù hợp.",
            404
        );
    }

    // Chỉ ghi nhật ký trong quá trình tiếp nhận và chăm sóc.
    if (
        !ACTIVE_CARE_STATUSES.includes(appointment.status) ||
        !appointment.checkedInAt
    ) {
        throw new AppError(
            "Trạng thái lịch hẹn không cho phép ghi nhật ký.",
            409
        );
    }

    return appointment;
}

// Đọc lịch sử chỉnh sửa từ cột JSON của MariaDB hoặc MySQL.
function readEditHistory(value) {
    if (value === null || value === undefined) {
        return [];
    }

    let history = value;

    // MariaDB có thể trả JSON dưới dạng chuỗi.
    if (typeof value === "string") {
        try {
            history = JSON.parse(value);
        } catch {
            throw new AppError(
                "Không thể đọc lịch sử chỉnh sửa nhật ký.",
                500
            );
        }
    }

    if (!Array.isArray(history)) {
        throw new AppError(
            "Dữ liệu lịch sử chỉnh sửa không hợp lệ.",
            500
        );
    }

    return history;
}

// Chỉ trả các thông tin cần thiết của nhật ký.
function toCareRecordData(record) {
    const history = readEditHistory(
        record.editHistory
    );

    return {
        id: record.id,

        appointmentId: record.appointmentId,

        employeeId: record.employeeId,

        content: record.content,

        isPublic: Boolean(record.isPublic),

        revision: history.length,

        createdAt: record.createdAt,

        updatedAt: record.updatedAt,
    };
}

// CR01 - Tạo nhật ký chăm sóc cho lịch được phân công.
export function createCareRecord(
    user,
    appointmentId,
    body
) {
    return runChange(async (transaction) => {
        // Kiểm tra quyền nhân viên và trạng thái lịch hẹn.
        const appointment = await requireWritableAppointment(
            user,
            appointmentId,
            transaction
        );

        // Tạo nhật ký với nhân viên lấy từ lịch đã xác minh.
        const record = await repo.createCareRecord(
            {
                appointmentId: appointment.id,

                employeeId: appointment.employeeId,

                content: body.content,

                isPublic: body.isPublic,
            },
            transaction
        );

        return toCareRecordData(record);
    });
}

// CR02 - Chỉnh sửa nhật ký do chính nhân viên tạo.
export function updateCareRecord(
    user,
    appointmentId,
    recordId,
    body
) {
    return runChange(async (transaction) => {
        // Kiểm tra quyền và khóa lịch hẹn.
        const appointment = await requireWritableAppointment(
            user,
            appointmentId,
            transaction
        );

        // Khóa nhật ký của chính nhân viên phụ trách.
        const record = await repo.lockOwnCareRecord(
            appointment.id,
            recordId,
            appointment.employeeId,
            transaction
        );

        if (!record) {
            throw new AppError(
                "Không tìm thấy nhật ký chăm sóc phù hợp.",
                404
            );
        }

        // Đọc lịch sử chỉnh sửa hiện tại.
        const history = readEditHistory(
            record.editHistory
        );

        // Chặn ghi đè khi nhật ký đã được sửa ở nơi khác.
        if (body.expectedRevision !== history.length) {
            throw new AppError(
                "Nhật ký đã thay đổi. Vui lòng tải lại dữ liệu.",
                409
            );
        }

        // Giữ nguyên những thông tin không được gửi lên.
        const content = body.content ?? record.content;

        const isPublic =
            body.isPublic ?? Boolean(record.isPublic);

        // Không tạo lịch sử nếu dữ liệu không thay đổi.
        if (
            content === record.content &&
            isPublic === Boolean(record.isPublic)
        ) {
            throw new AppError(
                "Không có thông tin thay đổi.",
                409
            );
        }

        // Lưu phiên bản cũ trước khi chỉnh sửa.
        const previousVersion = {
            revision: history.length,

            content: record.content,

            isPublic: Boolean(record.isPublic),

            editedBy: user.id,

            editedAt: new Date().toISOString(),
        };

        // Tạo mảng mới để Sequelize nhận diện JSON đã thay đổi.
        const editHistory = [
            ...history,
            previousVersion,
        ];

        // Cập nhật nhật ký và lịch sử trong cùng giao dịch.
        const updated = await repo.updateCareRecord(
            record,
            {
                content,
                isPublic,
                editHistory,
            },
            transaction
        );

        return toCareRecordData(updated);
    });
}

// Xác định phạm vi dữ liệu nhật ký theo tài khoản đăng nhập.
async function getCareReadScope(user, transaction) {
    // ADMIN được xem toàn bộ nhật ký.
    if (user.role === USER_ROLES.ADMIN) {
        return {
            appointmentWhere: {},
            recordWhere: {},
            employeeId: null,
            customerId: null,
        };
    }

    // STAFF chỉ được xem lịch hẹn đang được phân công.
    if (user.role === USER_ROLES.STAFF) {
        const employee = await repo.findEmployeeByUserId(
            user.id,
            transaction
        );

        if (!employee) {
            throw new AppError(
                "Nhân viên không còn quyền truy cập.",
                403
            );
        }

        return {
            appointmentWhere: {
                employeeId: employee.id,
            },

            recordWhere: {},

            employeeId: employee.id,
            customerId: null,
        };
    }

    // CUSTOMER chỉ xem nhật ký được chia sẻ thuộc lịch của mình.
    if (user.role === USER_ROLES.CUSTOMER) {
        const customer = await repo.findCustomerByUserId(
            user.id,
            transaction
        );

        if (!customer) {
            throw new AppError(
                "Không tìm thấy hồ sơ khách hàng.",
                403
            );
        }

        return {
            appointmentWhere: {
                customerId: customer.id,
            },

            recordWhere: {
                isPublic: true,
            },

            employeeId: null,
            customerId: customer.id,
        };
    }

    throw new AppError(
        "Bạn không có quyền xem nhật ký chăm sóc.",
        403
    );
}

// Nhóm danh sách hình ảnh theo mã nhật ký chăm sóc.
function groupCareImages(images) {
    const imageMap = new Map();

    for (const image of images) {
        const recordId = image.careRecordId;

        if (!imageMap.has(recordId)) {
            imageMap.set(recordId, []);
        }

        imageMap.get(recordId).push({
            id: image.id,

            imageType: image.imageType,

            createdAt: image.createdAt,
        });
    }

    return imageMap;
}

// Chuẩn hóa nhật ký và đường dẫn xem ảnh theo quyền truy cập.
function toCareHistoryData(
    record,
    imageMap,
    user,
    scope
) {
    const appointment = record.appointment;

    const images = imageMap.get(record.id) ?? [];

    // Tạo đường dẫn API đọc ảnh riêng tư.
    const imageData = images.map(image => ({
        id: image.id,

        imageType: image.imageType,

        createdAt: image.createdAt,

        imageEndpoint:
            `/api/v1/appointments/${record.appointmentId}` +
            `/care-records/${record.id}` +
            `/images/${image.id}`,
    }));

    const result = {
        id: record.id,

        appointmentId: record.appointmentId,

        appointmentCode: appointment.appointmentCode,

        appointmentStatus: appointment.status,

        petId: appointment.petId,

        startTime: appointment.startTime,

        completedAt: appointment.completedAt,

        content: record.content,

        employeeName: record.employee?.fullName ?? null,

        images: imageData,

        createdAt: record.createdAt,

        updatedAt: record.updatedAt,
    };

    // Thông tin nội bộ chỉ trả cho ADMIN và STAFF.
    if (user.role !== USER_ROLES.CUSTOMER) {
        result.employeeId = record.employeeId;

        result.isPublic = Boolean(record.isPublic);
    }

    // Trả phiên bản hiện tại cho nhân viên được phép chỉnh sửa.
    if (
        user.role === USER_ROLES.STAFF &&
        scope.employeeId === record.employeeId
    ) {
        result.revision = readEditHistory(
            record.editHistory
        ).length;

        result.canEdit =
            ACTIVE_CARE_STATUSES.includes(
                appointment.status
            );
    }

    return result;
}

// Đọc danh sách nhật ký và hình ảnh theo phân trang.
async function readCareRecords(
    user,
    scope,
    appointmentWhere,
    query,
    transaction
) {
    const options = getPaginationOptions(query);

    // Lấy nhật ký sau khi đã lọc quyền.
    const { rows, count } = await repo.findCareRecords(
        appointmentWhere,
        scope.recordWhere,
        options,
        user.role === USER_ROLES.STAFF,
        transaction
    );

    // Chỉ lấy ảnh của những nhật ký được phép xem.
    const recordIds = rows.map(record => record.id);

    const images = await repo.findCareImages(
        recordIds,
        transaction
    );

    const imageMap = groupCareImages(images);

    // Chuẩn hóa dữ liệu trả về.
    const data = rows.map(record =>
        toCareHistoryData(
            record,
            imageMap,
            user,
            scope
        )
    );

    return {
        data,

        pagination: buildPagination(
            query,
            count
        ),
    };
}

// CR03 - Xem toàn bộ nhật ký được phép đọc của một lịch hẹn.
export function getAppointmentCareRecords(
    user,
    appointmentId,
    query
) {
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        async (transaction) => {
            // Xác định phạm vi quyền.
            const scope = await getCareReadScope(
                user,
                transaction
            );

            const appointmentWhere = {
                ...scope.appointmentWhere,
                id: appointmentId,
            };

            // Kiểm tra quyền truy cập lịch hẹn.
            const appointment =
                await repo.findAccessibleAppointment(
                    appointmentWhere,
                    transaction
                );

            if (!appointment) {
                throw new AppError(
                    "Không tìm thấy lịch hẹn phù hợp.",
                    404
                );
            }

            // Đọc nhật ký và ảnh đính kèm.
            return readCareRecords(
                user,
                scope,
                appointmentWhere,
                query,
                transaction
            );
        }
    );
}

// CR04 - Xem lịch sử chăm sóc của một thú cưng.
export function getPetCareHistory(
    user,
    petId,
    query
) {
    return sequelize.transaction(
        {
            isolationLevel:
                Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        },
        async (transaction) => {
            // Xác định phạm vi quyền.
            const scope = await getCareReadScope(
                user,
                transaction
            );

            const petWhere = {
                id: petId,
            };

            // Khách hàng chỉ được xem thú cưng của mình.
            if (user.role === USER_ROLES.CUSTOMER) {
                petWhere.customerId = scope.customerId;
            }

            const appointmentWhere = {
                ...scope.appointmentWhere,
                petId,
            };

            // Nhân viên phải từng được phân công lịch của thú cưng.
            if (user.role === USER_ROLES.STAFF) {
                const appointment =
                    await repo.findAccessibleAppointment(
                        appointmentWhere,
                        transaction
                    );

                if (!appointment) {
                    throw new AppError(
                        "Không tìm thấy thú cưng phù hợp.",
                        404
                    );
                }
            }

            // Kiểm tra hồ sơ thú cưng.
            const pet = await repo.findAccessiblePet(
                petWhere,
                transaction
            );

            if (!pet) {
                throw new AppError(
                    "Không tìm thấy thú cưng phù hợp.",
                    404
                );
            }

            // Lấy lịch sử chăm sóc theo những lịch được phép xem.
            return readCareRecords(
                user,
                scope,
                appointmentWhere,
                query,
                transaction
            );
        }
    );
}