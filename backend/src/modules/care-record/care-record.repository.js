import { Op } from "sequelize";

import {
    Appointment,
    CareRecord,
    CareImage,
    Customer,
    Employee,
    Pet,
} from "../../models/index.js";

// Tạo nhật ký chăm sóc mới.
export function createCareRecord(data, transaction) {
    return CareRecord.create(
        {
            appointmentId: data.appointmentId,

            employeeId: data.employeeId,

            content: data.content,

            isPublic: data.isPublic,

            editHistory: null,
        },
        {
            transaction,
        }
    );
}

// Khóa nhật ký thuộc đúng lịch hẹn và người ghi.
export function lockOwnCareRecord(
    appointmentId,
    recordId,
    employeeId,
    transaction
) {
    return CareRecord.unscoped().findOne({
        where: {
            id: recordId,
            appointmentId,
            employeeId,
        },

        attributes: [
            "id",
            "appointmentId",
            "employeeId",
            "content",
            "isPublic",
            "editHistory",
            "createdAt",
            "updatedAt",
        ],

        transaction,
        lock: transaction.LOCK.UPDATE,
    });
}

// Cập nhật nội dung, quyền chia sẻ và lịch sử chỉnh sửa.
export async function updateCareRecord(
    record,
    data,
    transaction
) {
    await record.update(
        {
            content: data.content,

            isPublic: data.isPublic,

            editHistory: data.editHistory,
        },
        {
            transaction,
        }
    );

    return record;
}

// Tìm hồ sơ khách hàng theo tài khoản đăng nhập.
export function findCustomerByUserId(userId, transaction) {
    return Customer.findOne({
        where: {
            userId,
        },

        attributes: ["id"],

        transaction,
    });
}

// Tìm nhân viên đang hoạt động theo tài khoản đăng nhập.
export function findEmployeeByUserId(userId, transaction) {
    return Employee.findOne({
        where: {
            userId,
            status: "ACTIVE",
        },

        attributes: ["id"],

        transaction,
    });
}

// Kiểm tra lịch hẹn thuộc phạm vi được phép xem.
export function findAccessibleAppointment(
    where,
    transaction
) {
    return Appointment.findOne({
        where,

        attributes: [
            "id",
            "appointmentCode",
            "petId",
            "customerId",
            "employeeId",
            "status",
        ],

        transaction,
    });
}

// Tìm thú cưng theo phạm vi quyền của người truy cập.
export function findAccessiblePet(
    where,
    transaction
) {
    return Pet.findOne({
        where,

        attributes: [
            "id",
            "name",
            "customerId",
        ],

        // Cho phép tra cứu lịch sử của thú cưng đã xóa mềm.
        paranoid: false,

        transaction,
    });
}

// Lấy danh sách nhật ký theo phạm vi lịch hẹn và quyền chia sẻ.
export function findCareRecords(
    appointmentWhere,
    recordWhere,
    options,
    includeRevision,
    transaction
) {
    const attributes = [
        "id",
        "appointmentId",
        "employeeId",
        "content",
        "isPublic",
        "createdAt",
        "updatedAt",
    ];

    // Chỉ đọc lịch sử khi cần tính phiên bản chỉnh sửa cho STAFF.
    if (includeRevision) {
        attributes.push("editHistory");
    }

    const RecordModel = includeRevision
        ? CareRecord.unscoped()
        : CareRecord;

    return RecordModel.findAndCountAll({
        where: recordWhere,

        attributes,

        include: [
            {
                model: Appointment,
                as: "appointment",
                required: true,

                where: appointmentWhere,

                attributes: [
                    "id",
                    "appointmentCode",
                    "petId",
                    "status",
                    "startTime",
                    "completedAt",
                ],
            },

            {
                model: Employee,
                as: "employee",
                required: false,

                // Giữ tên người ghi kể cả khi đã nghỉ việc.
                paranoid: false,

                attributes: [
                    "id",
                    "fullName",
                ],
            },
        ],

        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        limit: options.limit,
        offset: options.offset,

        distinct: true,

        transaction,
    });
}

// Lấy danh sách ảnh của các nhật ký trong trang hiện tại.
export function findCareImages(
    recordIds,
    transaction
) {
    if (!recordIds.length) {
        return Promise.resolve([]);
    }

    return CareImage.findAll({
        where: {
            careRecordId: {
                [Op.in]: recordIds,
            },
        },

        attributes: [
            "id",
            "careRecordId",
            "imageType",
            "createdAt",
        ],

        order: [
            ["createdAt", "ASC"],
            ["id", "ASC"],
        ],

        transaction,
    });
}