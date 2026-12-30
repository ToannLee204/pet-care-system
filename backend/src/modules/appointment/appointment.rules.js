import { SLOT_MINUTES } from "../../constants/service-price.constant.js";

import {
    APPOINTMENT_LIMITS as LIMITS,
    APPOINTMENT_STATUSES as STATUS,
} from "../../constants/appointment.constant.js";

// Số mili giây trong một phút.
const MINUTE_MS = 60_000;

// Số mili giây trong một ngày.
const DAY_MS = 24 * 60 * MINUTE_MS;

// Số mili giây trong một khung giờ đặt lịch.
const SLOT_MS = SLOT_MINUTES * MINUTE_MS;


// Kiểm tra thời điểm do Service truyền vào hoặc đọc từ Sequelize.
function toMs(value) {
    if (
        !(value instanceof Date) ||
        !Number.isFinite(value.getTime())
    ) {
        throw new RangeError("Thời điểm không hợp lệ.");
    }

    return value.getTime();
}


// Chuyển ngày và giờ hẹn thành thời điểm theo múi giờ Việt Nam.
export function parseAppointmentStart(workDate, time) {
    // Kiểm tra định dạng ngày hẹn.
    if (
        typeof workDate !== "string" ||
        !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(workDate)
    ) {
        throw new RangeError(
            "Ngày hẹn phải có dạng YYYY-MM-DD."
        );
    }

    // Kiểm tra ngày thực tế có tồn tại hay không.
    const day = new Date(workDate + "T00:00:00Z");

    if (
        !Number.isFinite(day.getTime()) ||
        day.toISOString().slice(0, 10) !== workDate
    ) {
        throw new RangeError(
            "Ngày hẹn không tồn tại."
        );
    }

    // Chấp nhận định dạng HH:mm hoặc HH:mm:00.
    const pattern = /^([01]\d|2[0-3]):[0-5]\d(?::00)?$/;

    if (
        typeof time !== "string" ||
        !pattern.test(time)
    ) {
        throw new RangeError(
            "Giờ hẹn phải có dạng HH:mm hoặc HH:mm:00."
        );
    }

    // Kiểm tra giờ hẹn có đúng đầu khung 15 phút hay không.
    if (Number(time.slice(3, 5)) % SLOT_MINUTES !== 0) {
        throw new RangeError(
            "Giờ hẹn không đúng khung giờ."
        );
    }

    // Ghép ngày và giờ theo múi giờ của cơ sở.
    return new Date(
        workDate + "T" + time.slice(0, 5) + ":00+07:00"
    );
}


// Tính thời gian bắt đầu, kết thúc và các khung giờ cần giữ.
export function buildAppointmentWindow(
    workDate,
    time,
    totalDuration
) {
    // Chuẩn hóa thời điểm bắt đầu lịch hẹn.
    const startTime = parseAppointmentStart(
        workDate,
        time
    );

    // Kiểm tra tổng thời lượng dịch vụ.
    if (
        !Number.isSafeInteger(totalDuration) ||
        totalDuration <= 0 ||
        totalDuration % SLOT_MINUTES !== 0
    ) {
        throw new RangeError(
            "Thời lượng phải là số nguyên dương chia hết cho độ dài khung."
        );
    }

    // Chuyển giờ bắt đầu thành số phút tính từ đầu ngày.
    const startMinutes =
        Number(time.slice(0, 2)) * 60 +
        Number(time.slice(3, 5));

    // Không cho phép lịch hẹn kéo dài sang ngày tiếp theo.
    if (startMinutes + totalDuration > 24 * 60) {
        throw new RangeError(
            "Lịch hẹn vượt quá ngày làm việc."
        );
    }

    // Tính tổng số khung giờ cần giữ.
    const requiredSlots = totalDuration / SLOT_MINUTES;

    const slotTimes = [];

    // Tạo danh sách thời điểm bắt đầu của từng khung giờ.
    for (let i = 0; i < requiredSlots; i++) {
        slotTimes.push(
            new Date(
                startTime.getTime() + i * SLOT_MS
            )
        );
    }

    // Tính thời điểm kết thúc dự kiến.
    const endTime = new Date(
        startTime.getTime() + totalDuration * MINUTE_MS
    );

    return {
        startTime,
        endTime,
        requiredSlots,
        slotTimes,
    };
}


// Kiểm tra thời gian khách hàng được phép đặt lịch online.
export function canBookOnline(startTime, now) {
    const start = toMs(startTime);
    const current = toMs(now);

    return (
        start % SLOT_MS === 0 &&
        start > current &&
        start <= current + LIMITS.MAX_ADVANCE_DAYS * DAY_MS
    );
}


// Tính thời hạn giữ chỗ của lịch chờ xác nhận.
export function getPendingExpiry(startTime, requestedAt) {
    const start = toMs(startTime);
    const requested = toMs(requestedAt);

    // Không tạo hạn giữ chỗ cho lịch đã bắt đầu.
    if (start <= requested) {
        throw new RangeError(
            "Giờ hẹn phải sau thời điểm gửi yêu cầu."
        );
    }

    // Tính thời hạn giữ chỗ tối đa.
    const deadline =
        requested +
        LIMITS.PENDING_HOLD_MINUTES * MINUTE_MS;

    // Chọn mốc sớm hơn giữa hạn giữ chỗ và giờ bắt đầu.
    return new Date(
        Math.min(start, deadline)
    );
}


// Kiểm tra lịch chờ xác nhận đã hết hạn hay chưa.
export function isPendingExpired(appointment, now) {
    return (
        appointment.status === STATUS.PENDING &&
        toMs(now) >= toMs(appointment.expiredAt)
    );
}


// Kiểm tra điều kiện khách hàng tự đổi hoặc hủy lịch.
export function canCustomerChange(appointment, now) {
    // Chỉ cho phép thao tác với lịch chờ hoặc đã xác nhận.
    if (
        appointment.status !== STATUS.PENDING &&
        appointment.status !== STATUS.CONFIRMED
    ) {
        return false;
    }

    // Không cho phép thay đổi lịch chờ đã hết hạn.
    if (isPendingExpired(appointment, now)) {
        return false;
    }

    // Tính khoảng thời gian còn lại trước giờ hẹn.
    const remaining =
        toMs(appointment.startTime) - toMs(now);

    return (
        remaining >=
        LIMITS.CUSTOMER_CHANGE_NOTICE_MINUTES * MINUTE_MS
    );
}


// Kiểm tra điều kiện đánh dấu khách hàng vắng mặt.
export function canMarkNoShow(appointment, now) {
    // Chỉ xử lý lịch đã xác nhận và chưa tiếp nhận thú cưng.
    if (
        appointment.status !== STATUS.CONFIRMED ||
        appointment.checkedInAt != null
    ) {
        return false;
    }

    // Tính thời gian đã chờ kể từ giờ hẹn.
    const waited =
        toMs(now) - toMs(appointment.startTime);

    return (
        waited >=
        LIMITS.NO_SHOW_GRACE_MINUTES * MINUTE_MS
    );
}