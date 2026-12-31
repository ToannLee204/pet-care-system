import { AppError } from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import {
    runChange,
} from "./appointment-decision.service.js";

import {
    lockAssignedAppointment,
} from "./appointment-decision.repository.js";

import {
    createInvoiceForAppointment,
} from "../invoice/invoice.service.js";

import * as repo from "./appointment-ready.repository.js";

// Kiểm tra điều kiện hoàn thành chăm sóc.
function requireReadyForPickup(appointment, now) {
    if (!appointment) {
        throw new AppError(
            "Không tìm thấy lịch hẹn phù hợp.",
            404
        );
    }

    // Chỉ cho phép hoàn thành lịch đang chăm sóc.
    if (
        appointment.status !==
        APPOINTMENT_STATUSES.IN_PROGRESS
    ) {
        throw new AppError(
            "Chỉ được hoàn thành lịch đang chăm sóc.",
            409
        );
    }

    // Kiểm tra các mốc thời gian bắt buộc.
    if (
        !appointment.checkedInAt ||
        !appointment.startedAt
    ) {
        throw new AppError(
            "Lịch hẹn chưa được tiếp nhận hoặc bắt đầu chăm sóc.",
            409
        );
    }

    // Ngăn hoàn thành nhiều lần.
    if (
        appointment.readyAt ||
        appointment.completedAt
    ) {
        throw new AppError(
            "Lịch hẹn đã hoàn thành chăm sóc.",
            409
        );
    }

    // Kiểm tra thứ tự thời gian thực tế.
    if (
        appointment.startedAt < appointment.checkedInAt ||
        now < appointment.startedAt
    ) {
        throw new AppError(
            "Thời gian thực hiện dịch vụ không hợp lệ.",
            409
        );
    }
}

// AP24 - Hoàn thành chăm sóc và chuyển sang chờ khách đến đón.
export async function readyForPickup(user, id) {
    // Chỉ nhân viên có quyền xác nhận hoàn thành chăm sóc.
    if (
        !user?.id ||
        user.role !== USER_ROLES.STAFF
    ) {
        throw new AppError(
            "Chỉ nhân viên được phép hoàn thành chăm sóc.",
            403
        );
    }

    const result = await runChange(async (transaction) => {
        // Khóa lịch hẹn thuộc đúng nhân viên đang phụ trách.
        const appointment = await lockAssignedAppointment(
            id,
            user.id,
            transaction
        );

        // Lấy thời điểm hoàn thành theo máy chủ.
        const readyAt = new Date(
            Math.floor(Date.now() / 1000) * 1000
        );

        // Kiểm tra điều kiện hoàn thành.
        requireReadyForPickup(
            appointment,
            readyAt
        );

        // Lập hóa đơn chưa thanh toán.
        const invoice = await createInvoiceForAppointment(
            appointment,
            user.id,
            transaction
        );

        // Cập nhật trạng thái, trả khung giờ và ghi lịch sử.
        return repo.saveReadyForPickup(
            appointment,
            invoice,
            user.id,
            readyAt,
            transaction
        );
    });

    // Điểm tích hợp thông báo khách đến đón sau khi commit.
    // Sẽ triển khai khi xây dựng module thông báo.

    return result;
}