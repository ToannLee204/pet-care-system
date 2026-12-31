import {
    checkInAppointmentSchema,
} from "./appointment-check-in.validation.js";

// Tái sử dụng validation cân nặng và loại lông của Check-in.
export const reEstimateAppointmentSchema =
    checkInAppointmentSchema;

