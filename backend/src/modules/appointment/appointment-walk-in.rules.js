import {
    SLOT_MINUTES,
} from "../../constants/service-price.constant.js";

import {
    buildAppointmentWindow,
} from "./appointment.rules.js";


// Độ dài một khung giờ tính bằng mili giây.
const SLOT_MS = SLOT_MINUTES * 60_000;

// Độ lệch múi giờ Việt Nam so với UTC.
const VN_OFFSET_MS = 7 * 60 * 60_000;


// Tính thời gian phục vụ và các khung cần giữ khi khách đến trực tiếp.
export function buildImmediateWindow(
    now,
    totalDuration
) {
    // Kiểm tra thời điểm hiện tại.
    if (
        !(now instanceof Date) ||
        !Number.isFinite(now.getTime())
    ) {
        throw new RangeError(
            "Thời điểm tiếp nhận không hợp lệ."
        );
    }

    // Kiểm tra tổng thời lượng dịch vụ.
    if (
        !Number.isSafeInteger(totalDuration) ||
        totalDuration <= 0 ||
        totalDuration % SLOT_MINUTES !== 0
    ) {
        throw new RangeError(
            "Thời lượng dịch vụ không hợp lệ."
        );
    }

    // Database hiện tại lưu DATETIME chính xác đến giây.
    const startMs =
        Math.floor(now.getTime() / 1000) * 1000;

    // Tính thời điểm kết thúc thực tế theo thời lượng dịch vụ.
    const endMs =
        startMs + totalDuration * 60_000;

    // Làm tròn xuống đầu khung giờ đang diễn ra.
    const first =
        Math.floor(startMs / SLOT_MS) * SLOT_MS;

    // Làm tròn lên để giữ đủ phần thời gian cuối dịch vụ.
    const limit =
        Math.ceil(endMs / SLOT_MS) * SLOT_MS;

    // Chuyển thời điểm đầu khung sang ngày giờ Việt Nam.
    const local = new Date(
        first + VN_OFFSET_MS
    ).toISOString();

    const workDate = local.slice(0, 10);

    const time = local.slice(11, 16);

    // Tổng số phút cần giữ chỗ, bao gồm hai phần thời gian lẻ.
    const reservedMinutes =
        (limit - first) / 60_000;

    // Xác định số phút tính từ đầu ngày.
    const minuteOfDay =
        Number(time.slice(0, 2)) * 60 +
        Number(time.slice(3));

    // Không cho phép phục vụ kéo dài sang ngày tiếp theo.
    if (
        minuteOfDay + reservedMinutes > 1440
    ) {
        return null;
    }

    // Tái sử dụng hàm tạo khung giờ của phần 14.3.
    const {
        slotTimes,
    } = buildAppointmentWindow(
        workDate,
        time,
        reservedMinutes
    );

    return {
        workDate,

        // Giờ đầu khung dùng để kiểm tra phân ca.
        time,

        // Thời gian phục vụ dự kiến.
        startTime: new Date(startMs),

        endTime: new Date(endMs),

        // Các khung cần ghi vào reserved_slots.
        slotTimes,
    };
}


// Kiểm tra transaction có bị kéo dài sang khung giờ tiếp theo.
export function isCurrentWalkInSlot(
    slotTime,
    now
) {
    const elapsed =
        now.getTime() - slotTime.getTime();

    return (
        elapsed >= 0 &&
        elapsed < SLOT_MS
    );
}