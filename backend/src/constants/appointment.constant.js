// Trạng thái của lịch hẹn theo bảng appointments.
export const APPOINTMENT_STATUSES = Object.freeze({
    PENDING: "PENDING",
    CONFIRMED: "CONFIRMED",
    CHECKED_IN: "CHECKED_IN",
    IN_PROGRESS: "IN_PROGRESS",
    READY_FOR_PICKUP: "READY_FOR_PICKUP",
    COMPLETED: "COMPLETED",
    CANCELLED: "CANCELLED",
    REJECTED: "REJECTED",
    NO_SHOW: "NO_SHOW",
});

// Kênh tiếp nhận lịch hẹn.
export const BOOKING_SOURCES = Object.freeze({
    ONLINE: "ONLINE",
    WALK_IN: "WALK_IN",
    PHONE: "PHONE",
});

// Phân biệt dịch vụ đặt ban đầu với dịch vụ phát sinh.
export const APPOINTMENT_DETAIL_TYPES = Object.freeze({
    ORIGINAL: "ORIGINAL",
    ADDITIONAL: "ADDITIONAL",
});

// Các sự kiện được phép ghi vào lịch sử lịch hẹn.
export const APPOINTMENT_ACTIONS = Object.freeze({
    CREATED: "CREATED",
    STATUS_CHANGED: "STATUS_CHANGED",
    RESCHEDULED: "RESCHEDULED",
    REASSIGNED: "REASSIGNED",
    SERVICE_ADDED: "SERVICE_ADDED",
    PRICE_UPDATED: "PRICE_UPDATED",
    EXPIRED: "EXPIRED",
});

// Các trạng thái đang chiếm thời gian của nhân viên và thú cưng.
export const SLOT_HOLDING_STATUSES = Object.freeze([
    APPOINTMENT_STATUSES.PENDING,
    APPOINTMENT_STATUSES.CONFIRMED,
    APPOINTMENT_STATUSES.CHECKED_IN,
    APPOINTMENT_STATUSES.IN_PROGRESS,
]);

// Các lịch hẹn chưa kết thúc hoàn toàn.
export const OPEN_APPOINTMENT_STATUSES = Object.freeze([
    ...SLOT_HOLDING_STATUSES,
    APPOINTMENT_STATUSES.READY_FOR_PICKUP,
]);

// Các giới hạn thời gian trong nghiệp vụ đặt lịch.
export const APPOINTMENT_LIMITS = Object.freeze({
    MAX_ADVANCE_DAYS: 30,
    PENDING_HOLD_MINUTES: 30,
    CUSTOMER_CHANGE_NOTICE_MINUTES: 120,
    NO_SHOW_GRACE_MINUTES: 15,
});