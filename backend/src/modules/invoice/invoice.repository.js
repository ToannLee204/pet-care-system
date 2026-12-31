import {
    Invoice,
    AppointmentDetail,
} from "../../models/index.js";

import {
    INVOICE_STATUSES,
} from "../../constants/invoice.constant.js";

// Khóa và kiểm tra hóa đơn hiện có của lịch hẹn.
export function lockInvoiceByAppointmentId(
    appointmentId,
    transaction
) {
    return Invoice.findOne({
        where: {
            appointmentId,
        },

        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Khóa các dịch vụ đã thực hiện để tính tiền hóa đơn.
export function lockInvoiceDetails(
    appointmentId,
    transaction
) {
    return AppointmentDetail.findAll({
        where: {
            appointmentId,
        },

        attributes: [
            "id",
            "serviceId",
            "serviceName",
            "price",
            "duration",
            "detailType",
            "customerApprovedAt",
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Tạo hóa đơn chưa thanh toán cho lịch hẹn.
export function createInvoice(data, transaction) {
    return Invoice.create(
        {
            invoiceCode: data.invoiceCode,

            appointmentId: data.appointmentId,

            totalAmount: data.totalAmount,

            status: INVOICE_STATUSES.UNPAID,

            createdBy: data.createdBy,

            note: null,
        },
        {
            transaction,
        }
    );
}