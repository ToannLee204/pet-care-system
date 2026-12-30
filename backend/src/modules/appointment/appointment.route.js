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
    createWalkInSchema,
    createPhoneSchema,
} from "./appointment-booking.validation.js";

import {
    createOnlineAppointment,
    createWalkInAppointment,
    createPhoneAppointment,
} from "./appointment-booking.controller.js";


const router = Router();


// AP01 - Tìm giờ trống theo thú cưng, dịch vụ và ngày hẹn.
router.post(
    "/available-times",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),

    validate(availableTimesSchema),

    getAvailableTimes
);


// AP02 - Khách hàng tự đặt lịch online.
router.post(
    "/",

    authenticate,

    authorize(
        USER_ROLES.CUSTOMER
    ),

    validate(createOnlineAppointmentSchema),

    createOnlineAppointment
);


// AP03 - Admin hoặc nhân viên đặt lịch tại quầy.
router.post(
    "/walk-in",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),

    validate(createWalkInSchema),

    createWalkInAppointment
);


// AP04 - Admin hoặc nhân viên đặt lịch qua điện thoại.
router.post(
    "/phone",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),

    validate(createPhoneSchema),

    createPhoneAppointment
);

export default router;