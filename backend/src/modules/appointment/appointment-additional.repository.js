import { Op } from "sequelize";

import {
    AppointmentDetail,
    ComboService,
    Invoice,
} from "../../models/index.js";

// Lấy toàn bộ dịch vụ hiện có trong lịch hẹn.
export function findExistingDetails(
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
        ],

        order: [
            ["id", "ASC"],
        ],

        transaction,
    });
}

// Lấy các dịch vụ thành phần của những combo đã đặt.
export function findExistingComponents(
    serviceIds,
    transaction
) {
    return ComboService.findAll({
        where: {
            comboId: {
                [Op.in]: serviceIds,
            },
        },

        attributes: [
            "comboId",
            "serviceId",
        ],

        order: [
            ["comboId", "ASC"],
            ["serviceId", "ASC"],
        ],

        transaction,
    });
}

// Kiểm tra lịch hẹn đã lập hóa đơn hay chưa.
export function findAppointmentInvoice(
    appointmentId,
    transaction
) {
    return Invoice.findOne({
        where: {
            appointmentId,
        },

        attributes: [
            "id",
            "status",
        ],

        transaction,
    });
}