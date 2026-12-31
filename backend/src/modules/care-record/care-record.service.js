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