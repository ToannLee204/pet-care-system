import path from "node:path";

import { readFile } from "node:fs/promises";

import { fileURLToPath } from "node:url";

import { AppError } from "../../errors/app.error.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    saveImage,
    deleteImage,
} from "../../utils/image.util.js";

import {
    runChange,
} from "../appointment/appointment-decision.service.js";

import {
    requireWritableAppointment,
} from "../care-record/care-record.service.js";

import * as repo from "./care-image.repository.js";

// Xác định thư mục chứa hình ảnh chăm sóc riêng tư.
const CARE_IMAGE_DIRECTORY = fileURLToPath(
    new URL("../../../uploads/care/", import.meta.url)
);

// Định dạng tên ảnh do hệ thống tạo bằng randomUUID.
const CARE_IMAGE_PATTERN =
    /^\/uploads\/care\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp)$/i;

// Kiểm tra quyền nhân viên đối với nhật ký cần thêm ảnh.
async function requireWritableRecord(
    user,
    appointmentId,
    recordId,
    transaction
) {
    // Kiểm tra lịch hẹn và nhân viên đang phụ trách.
    const appointment = await requireWritableAppointment(
        user,
        appointmentId,
        transaction
    );

    // Kiểm tra nhật ký thuộc chính nhân viên thực hiện.
    const record = await repo.lockWritableRecord(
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

    return record;
}

// Dọn ảnh vừa tạo khi giao dịch chắc chắn chưa được commit.
async function cleanupCareImage(imageUrl) {
    if (!imageUrl) {
        return;
    }

    try {
        await deleteImage(
            "care",
            imageUrl
        );
    } catch (error) {
        // Ghi nhận lỗi nội bộ để xử lý tệp còn tồn đọng.
        console.error(
            "Không thể dọn hình ảnh chăm sóc.",
            {
                imageUrl,
                error: error.name,
            }
        );
    }
}

// CI01 - Thêm hình ảnh vào nhật ký chăm sóc.
export async function createCareImage(
    user,
    appointmentId,
    recordId,
    imageType,
    file
) {
    // Kiểm tra file ảnh được gửi lên.
    if (
        !file ||
        !Buffer.isBuffer(file.buffer) ||
        file.buffer.length === 0
    ) {
        throw new AppError(
            "Vui lòng chọn hình ảnh cần tải lên.",
            422
        );
    }

    // Kiểm tra quyền trước khi xử lý và ghi ảnh.
    await runChange(async (transaction) => {
        await requireWritableRecord(
            user,
            appointmentId,
            recordId,
            transaction
        );
    });

    // Xử lý ảnh bằng tiện ích dùng chung của hệ thống.
    const imageUrl = await saveImage(
        "care",
        file.buffer
    );

    let writeCompleted = false;

    try {
        return await runChange(async (transaction) => {
            // Khóa và kiểm tra lại sau khi xử lý ảnh.
            const record = await requireWritableRecord(
                user,
                appointmentId,
                recordId,
                transaction
            );

            // Lưu thông tin ảnh vào database.
            const image = await repo.createCareImage(
                {
                    careRecordId: record.id,
                    imageUrl,
                    imageType,
                },
                transaction
            );

            // Chuẩn bị dữ liệu trả về trước khi commit.
            const result = {
                id: image.id,

                careRecordId: image.careRecordId,

                imageType: image.imageType,

                isPublic: Boolean(record.isPublic),

                imageEndpoint:
                    `/api/v1/appointments/${appointmentId}` +
                    `/care-records/${record.id}` +
                    `/images/${image.id}`,

                createdAt: image.createdAt,
            };

            // Callback đã hoàn thành, sau đó Sequelize sẽ commit.
            writeCompleted = true;

            return result;
        });
    } catch (error) {
        // Chỉ xóa file khi thao tác ghi chưa hoàn thành.
        if (!writeCompleted) {
            await cleanupCareImage(imageUrl);
        } else {
            // Giữ file nếu chưa xác định được kết quả commit.
            console.error(
                "Cần đối soát trạng thái lưu ảnh chăm sóc.",
                {
                    imageUrl,
                    error: error.name,
                }
            );
        }

        throw error;
    }
}

// CI02 - Đọc hình ảnh chăm sóc theo quyền truy cập.
export async function getCareImage(
    user,
    appointmentId,
    recordId,
    imageId
) {
    // Kiểm tra vai trò người truy cập.
    if (
        !user?.id ||
        ![
            USER_ROLES.ADMIN,
            USER_ROLES.STAFF,
            USER_ROLES.CUSTOMER,
        ].includes(user.role)
    ) {
        throw new AppError(
            "Bạn không có quyền xem hình ảnh chăm sóc.",
            403
        );
    }

    // Tìm ảnh theo đúng phạm vi quyền.
    const image = await repo.findAccessibleImage(
        user,
        appointmentId,
        recordId,
        imageId
    );

    if (!image) {
        throw new AppError(
            "Không tìm thấy hình ảnh chăm sóc.",
            404
        );
    }

    // Chỉ chấp nhận đường dẫn hợp lệ do hệ thống tạo.
    const match = CARE_IMAGE_PATTERN.exec(
        image.imageUrl
    );

    if (!match) {
        throw new AppError(
            "Đường dẫn hình ảnh không hợp lệ.",
            404
        );
    }

    // Ghép đường dẫn từ tên file đã được kiểm tra.
    const filePath = path.join(
        CARE_IMAGE_DIRECTORY,
        match[1]
    );

    try {
        return await readFile(filePath);
    } catch (error) {
        // File không còn tồn tại trên ổ đĩa.
        if (error.code === "ENOENT") {
            throw new AppError(
                "Không tìm thấy tệp hình ảnh.",
                404
            );
        }

        throw error;
    }
}

