import {
    APPOINTMENT_STATUSES as S,
} from "../../constants/appointment.constant.js";

import {
    lockAppointment,
} from "./appointment-decision.repository.js";

import {
    runChange,
    expired,
    expireLocked,
} from "./appointment-decision.service.js";

import {
    findDueAppointments,
} from "./appointment-expiry.repository.js";

// Số lượng lịch tối đa trong một lần truy vấn.
const BATCH_SIZE = 50;

// Khóa và xử lý một lịch hết hạn trong transaction riêng.
async function expireOne(id) {
    return runChange(async (tx) => {
        // 1. Khóa lịch và đọc dữ liệu mới nhất.
        const row = await lockAppointment(
            id,
            tx
        );

        // 2. Bỏ qua nếu lịch đã được xử lý bởi yêu cầu khác.
        if (
            !row ||
            row.status !== S.PENDING
        ) {
            return false;
        }

        // 3. Lấy thời điểm hiện tại sau khi lấy được khóa.
        const now = new Date();

        // 4. Kiểm tra lại thời hạn giữ chỗ.
        if (!expired(row, now)) {
            return false;
        }

        // 5. Hủy lịch, giải phóng khung giờ và ghi lịch sử EXPIRED.
        await expireLocked(
            row,
            now,
            tx
        );

        return true;
    });
}

// Quét và xử lý các lịch hẹn hết hạn theo từng nhóm.
export async function sweepExpiredAppointments(signal) {
    // Cố định thời điểm bắt đầu lượt quét.
    const cutoff = new Date();

    // Thống kê kết quả xử lý.
    const stats = {
        scanned: 0,
        cancelled: 0,
        skipped: 0,
        failed: 0,
    };

    // ID cuối cùng đã được kiểm tra.
    let afterId = 0;

    // Tiếp tục quét khi chưa có yêu cầu dừng tác vụ.
    while (!signal?.aborted) {
        // 1. Lấy danh sách lịch có thể đã hết hạn.
        const rows = await findDueAppointments(
            cutoff,
            afterId,
            BATCH_SIZE
        );

        // 2. Xử lý lần lượt từng lịch.
        for (const { id } of rows) {
            // Chờ lịch đang xử lý hoàn thành rồi mới dừng.
            if (signal?.aborted) {
                return stats;
            }

            afterId = id;

            stats.scanned++;

            try {
                const cancelled = await expireOne(id);

                if (cancelled) {
                    stats.cancelled++;
                } else {
                    stats.skipped++;
                }
            } catch (error) {
                // Một lịch gặp lỗi không làm dừng các lịch còn lại.
                stats.failed++;

                console.error(
                    "Lỗi xử lý lịch hết hạn",
                    {
                        appointmentId: id,

                        name: error.name,

                        code:
                            error.original?.code ??
                            error.statusCode,
                    }
                );
            }
        }

        // 3. Không còn đủ bản ghi cho một nhóm tiếp theo.
        if (rows.length < BATCH_SIZE) {
            break;
        }
    }

    return stats;
}

