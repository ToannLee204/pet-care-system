import {
    CareRecord,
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