import {
    AppointmentHistory,
    ReservedSlot,
} from "../../models/index.js";

import {
    APPOINTMENT_STATUSES,
    APPOINTMENT_ACTIONS,
} from "../../constants/appointment.constant.js";

// Chuyển lịch hẹn sang trạng thái chờ khách đến đón.
export async function saveReadyForPickup(
    appointment,
    invoice,
    userId,
    readyAt,
    transaction
) {
    // Lưu thông tin trước khi chuyển trạng thái.
    const oldStatus = appointment.status;

    const oldData = {
        readyAt: appointment.readyAt,
        totalPrice: Number(appointment.totalPrice),
    };

    // Cập nhật trạng thái và thời điểm hoàn thành chăm sóc.
    appointment.set({
        status: APPOINTMENT_STATUSES.READY_FOR_PICKUP,
        readyAt,
    });

    await appointment.save({
        transaction,
    });

    // Giải phóng toàn bộ khung giờ của lịch đã chăm sóc xong.
    const releasedSlots = await ReservedSlot.destroy({
        where: {
            appointmentId: appointment.id,
        },

        transaction,
    });

    // Ghi lịch sử hoàn thành chăm sóc.
    await AppointmentHistory.create(
        {
            appointmentId: appointment.id,

            changedBy: userId,

            action: APPOINTMENT_ACTIONS.STATUS_CHANGED,

            oldStatus,

            newStatus: appointment.status,

            oldData,

            newData: {
                readyAt,

                invoiceId: invoice.id,

                invoiceCode: invoice.invoiceCode,

                totalAmount: invoice.totalAmount,

                releasedSlots,
            },

            note: "Đã hoàn thành chăm sóc và lập hóa đơn.",
        },
        {
            transaction,
        }
    );

    return {
        id: appointment.id,

        appointmentCode: appointment.appointmentCode,

        petId: appointment.petId,

        employeeId: appointment.employeeId,

        status: appointment.status,

        checkedInAt: appointment.checkedInAt,

        startedAt: appointment.startedAt,

        readyAt: appointment.readyAt,

        estimatedPrice: Number(
            appointment.estimatedPrice
        ),

        totalPrice: Number(
            appointment.totalPrice
        ),

        totalDuration: appointment.totalDuration,

        releasedSlots,

        invoice,
    };
}