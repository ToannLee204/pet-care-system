import {
    startAppointmentSchema,
} from "./appointment-start.validation.js";

// Kiểm tra yêu cầu hoàn thành chăm sóc thú cưng.
export const readyForPickupSchema =
    startAppointmentSchema;