import { APPOINTMENT_STATUSES } from "./appointment.constant.js";

// Các trạng thái cho phép ghi nhật ký và bổ sung dịch vụ.
export const ACTIVE_CARE_STATUSES = Object.freeze([
    APPOINTMENT_STATUSES.CHECKED_IN,
    APPOINTMENT_STATUSES.IN_PROGRESS,
]);

// Phân loại ảnh theo giai đoạn chăm sóc.
export const CARE_IMAGE_TYPES = Object.freeze({
    BEFORE: "BEFORE",
    DURING: "DURING",
    AFTER: "AFTER",
});