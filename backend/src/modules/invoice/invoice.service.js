import { randomBytes } from "node:crypto";

import { AppError } from "../../errors/app.error.js";

import {
    INVOICE_LIMITS,
} from "../../constants/invoice.constant.js";

import {
    APPOINTMENT_DETAIL_TYPES,
    APPOINTMENT_STATUSES,
} from "../../constants/appointment.constant.js";

import * as repo from "./invoice.repository.js";

// Tạo mã hóa đơn ngẫu nhiên, không phụ thuộc số lượng hóa đơn.
function generateInvoiceCode() {
    const randomCode = randomBytes(10)
        .toString("hex")
        .toUpperCase();

    return `HD-${randomCode}`;
}

// Kiểm tra chi tiết dịch vụ và tính tổng tiền thực tế.
function calculateInvoiceTotal(appointment, details) {
    if (!details.length) {
        throw new AppError(
            "Lịch hẹn không có dịch vụ để lập hóa đơn.",
            409
        );
    }

    let totalAmount = 0;
    let totalDuration = 0;
    let hasOriginal = false;

    for (const detail of details) {
        const price = Number(detail.price);
        const duration = Number(detail.duration);

        // Kiểm tra đơn giá dịch vụ.
        if (
            detail.price === null ||
            !Number.isSafeInteger(price) ||
            price < 0
        ) {
            throw new AppError(
                "Đơn giá dịch vụ không hợp lệ.",
                409
            );
        }

        // Kiểm tra thời lượng dịch vụ.
        if (
            !Number.isSafeInteger(duration) ||
            duration <= 0
        ) {
            throw new AppError(
                "Thời lượng dịch vụ không hợp lệ.",
                409
            );
        }

        // Kiểm tra loại dịch vụ được ghi nhận.
        if (
            !Object.values(APPOINTMENT_DETAIL_TYPES)
                .includes(detail.detailType)
        ) {
            throw new AppError(
                "Loại chi tiết dịch vụ không hợp lệ.",
                409
            );
        }

        // Xác định dịch vụ được đặt ban đầu.
        if (
            detail.detailType ===
            APPOINTMENT_DETAIL_TYPES.ORIGINAL
        ) {
            hasOriginal = true;
        }

        // Dịch vụ phát sinh phải có xác nhận của khách hàng.
        if (
            detail.detailType ===
                APPOINTMENT_DETAIL_TYPES.ADDITIONAL &&
            !detail.customerApprovedAt
        ) {
            throw new AppError(
                "Có dịch vụ phát sinh chưa được khách hàng đồng ý.",
                409
            );
        }

        totalAmount += price;
        totalDuration += duration;

        // Kiểm tra giới hạn lưu trữ tổng tiền.
        if (
            !Number.isSafeInteger(totalAmount) ||
            totalAmount > INVOICE_LIMITS.MAX_TOTAL_AMOUNT
        ) {
            throw new AppError(
                "Tổng tiền hóa đơn vượt quá giới hạn.",
                409
            );
        }
    }

    // Lịch hẹn phải có ít nhất một dịch vụ ban đầu.
    if (!hasOriginal) {
        throw new AppError(
            "Không tìm thấy dịch vụ ban đầu của lịch hẹn.",
            409
        );
    }

    // Đối chiếu tổng tiền với lịch hẹn.
    if (totalAmount !== Number(appointment.totalPrice)) {
        throw new AppError(
            "Tổng tiền lịch hẹn không khớp chi tiết dịch vụ.",
            409
        );
    }

    // Đối chiếu tổng thời lượng với lịch hẹn.
    if (
        totalDuration !== Number(appointment.totalDuration)
    ) {
        throw new AppError(
            "Tổng thời lượng không khớp chi tiết dịch vụ.",
            409
        );
    }

    return totalAmount;
}

// Lập hóa đơn trong giao dịch hoàn thành chăm sóc.
export async function createInvoiceForAppointment(
    appointment,
    userId,
    transaction
) {
    // Chỉ lập hóa đơn cho lịch đang chăm sóc.
    if (
        appointment.status !==
        APPOINTMENT_STATUSES.IN_PROGRESS
    ) {
        throw new AppError(
            "Lịch hẹn không đủ điều kiện lập hóa đơn.",
            409
        );
    }

    // Kiểm tra hóa đơn đã tồn tại.
    const existing = await repo.lockInvoiceByAppointmentId(
        appointment.id,
        transaction
    );

    if (existing) {
        throw new AppError(
            "Lịch hẹn đã được lập hóa đơn.",
            409
        );
    }

    // Lấy toàn bộ dịch vụ đã chốt.
    const details = await repo.lockInvoiceDetails(
        appointment.id,
        transaction
    );

    // Tính và kiểm tra tổng tiền thực tế.
    const totalAmount = calculateInvoiceTotal(
        appointment,
        details
    );

    // Tạo hóa đơn chưa thanh toán.
    const invoice = await repo.createInvoice(
        {
            invoiceCode: generateInvoiceCode(),

            appointmentId: appointment.id,

            totalAmount,

            createdBy: userId,
        },
        transaction
    );

    return {
        id: invoice.id,

        invoiceCode: invoice.invoiceCode,

        appointmentId: invoice.appointmentId,

        totalAmount: Number(invoice.totalAmount),

        status: invoice.status,

        createdAt: invoice.createdAt,
    };
}

