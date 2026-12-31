import {
    CareImage,
    CareRecord,
    Appointment,
    Customer,
    Employee,
} from "../../models/index.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

// Khóa nhật ký thuộc đúng lịch hẹn và nhân viên ghi nhật ký.
export function lockWritableRecord(
    appointmentId,
    recordId,
    employeeId,
    transaction
) {
    return CareRecord.findOne({
        where: {
            id: recordId,
            appointmentId,
            employeeId,
        },

        attributes: [
            "id",
            "appointmentId",
            "employeeId",
            "isPublic",
        ],

        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Lưu thông tin hình ảnh chăm sóc vào database.
export function createCareImage(data, transaction) {
    return CareImage.create(
        {
            careRecordId: data.careRecordId,

            imageUrl: data.imageUrl,

            imageType: data.imageType,
        },
        {
            transaction,
        }
    );
}

// Tìm hình ảnh theo lịch hẹn, nhật ký và phạm vi quyền.
export function findAccessibleImage(
    user,
    appointmentId,
    recordId,
    imageId
) {
    const recordWhere = {
        id: recordId,
        appointmentId,
    };

    const appointmentWhere = {
        id: appointmentId,
    };

    const appointmentIncludes = [];

    // Khách hàng chỉ được xem nhật ký đã chia sẻ của mình.
    if (user.role === USER_ROLES.CUSTOMER) {
        recordWhere.isPublic = true;

        appointmentIncludes.push({
            model: Customer,
            as: "customer",
            required: true,

            attributes: [],

            where: {
                userId: user.id,
            },
        });
    }

    // Nhân viên chỉ được xem ảnh của lịch đang phụ trách.
    if (user.role === USER_ROLES.STAFF) {
        appointmentIncludes.push({
            model: Employee,
            as: "employee",
            required: true,

            attributes: [],

            where: {
                userId: user.id,
                status: "ACTIVE",
            },
        });
    }

    return CareImage.findOne({
        where: {
            id: imageId,
            careRecordId: recordId,
        },

        attributes: [
            "id",
            "careRecordId",
            "imageUrl",
            "imageType",
        ],

        include: [
            {
                model: CareRecord,
                as: "careRecord",
                required: true,

                attributes: [],

                where: recordWhere,

                include: [
                    {
                        model: Appointment,
                        as: "appointment",
                        required: true,

                        attributes: [],

                        where: appointmentWhere,

                        include: appointmentIncludes,
                    },
                ],
            },
        ],
    });
}