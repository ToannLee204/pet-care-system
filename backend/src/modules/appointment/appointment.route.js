import { Router } from "express";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    authenticate,
} from "../../middlewares/auth.middleware.js";

import {
    authorize,
} from "../../middlewares/authorize.middleware.js";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    availableTimesSchema,
} from "./appointment-availability.validation.js";

import {
    getAvailableTimes,
} from "./appointment-availability.controller.js";

import {
    createOnlineAppointmentSchema,
} from "./appointment-booking.validation.js";

import {
    createOnlineAppointment,
} from "./appointment-booking.controller.js";

const router = Router();


// AP01 - Tìm giờ trống theo thú cưng, dịch vụ và ngày hẹn.
router.post(
    "/available-times",

    // Yêu cầu đăng nhập.
    authenticate,

    // Chỉ cho phép các vai trò được thực hiện nghiệp vụ đặt lịch.
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),

    // Kiểm tra dữ liệu đầu vào.
    validate(availableTimesSchema),

    // Xử lý yêu cầu tìm giờ trống.
    getAvailableTimes
);

// AP02 - Khách hàng gửi yêu cầu đặt lịch online.
router.post(
    "/",

    // Yêu cầu đăng nhập.
    authenticate,

    // Chỉ cho phép khách hàng tự đặt lịch.
    authorize(USER_ROLES.CUSTOMER),

    // Kiểm tra dữ liệu đặt lịch.
    validate(createOnlineAppointmentSchema),

    // Xử lý yêu cầu đặt lịch online.
    createOnlineAppointment
);

export default router;