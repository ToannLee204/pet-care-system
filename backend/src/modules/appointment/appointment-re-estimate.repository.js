import {
    Appointment,
    AppointmentDetail,
    Employee,
} from "../../models/index.js";

// Tìm lịch hẹn theo phạm vi quyền của người thực hiện.
export async function findAppointmentForEstimate(
    id,
    staffUserId,
    transaction
) {
    const where = {
        id,
    };

    // Chỉ cho nhân viên báo giá lại lịch được phân công.
    if (staffUserId !== null) {
        const employee = await Employee.findOne({
            where: {
                userId: staffUserId,
                status: "ACTIVE",
            },

            attributes: ["id"],

            transaction,
        });

        if (!employee) {
            return null;
        }

        where.employeeId = employee.id;
    }

    return Appointment.findOne({
        where,

        attributes: [
            "id",
            "appointmentCode",
            "customerId",
            "petId",
            "employeeId",
            "status",
            "weight",
            "furType",
            "estimatedPrice",
            "totalPrice",
            "totalDuration",
            "startTime",
            "endTime",
            "checkedInAt",
            "startedAt",
        ],

        transaction,
    });
}

// Lấy các dịch vụ đã được ghi nhận trong lịch hẹn.
export function findDetailsForEstimate(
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