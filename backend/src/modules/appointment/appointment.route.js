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

import {
    personalAppointmentsSchema,
    adminAppointmentsSchema,
    appointmentDetailSchema,
} from "./appointment-read.validation.js";

import {
    getAppointments,
    getAppointmentDetail,
} from "./appointment-read.controller.js";

import {
    confirmAppointmentSchema,
    rejectAppointmentSchema,
    cancelAppointmentSchema,
    noShowAppointmentSchema,
} from "./appointment-decision.validation.js";

import {
    confirmAppointment,
    rejectAppointment,
    cancelAppointment,
    markNoShow,
} from "./appointment-decision.controller.js";

import {
    rescheduleTimesSchema,
    rescheduleSchema,
} from "./appointment-reschedule.validation.js";

import {
    getRescheduleTimes,
    rescheduleAppointment,
} from "./appointment-reschedule.controller.js";

import {
    reassignmentOptionsSchema,
    reassignSchema,
} from "./appointment-reassignment.validation.js";

import {
    getReassignmentOptions,
    reassignAppointment,
} from "./appointment-reassignment.controller.js";

import {
    markArrival,
} from "./appointment-decision.controller.js";

import {
    arrivalAppointmentSchema,
} from "./appointment-decision.validation.js";

import {
    checkInAppointment,
} from "./appointment-check-in.controller.js";

import {
    checkInAppointmentSchema,
} from "./appointment-check-in.validation.js";

import {
    reEstimateAppointment,
    confirmAdjustedCheckIn,
} from "./appointment-re-estimate.controller.js";

import {
    reEstimateAppointmentSchema,
    confirmAdjustedCheckInSchema,
} from "./appointment-re-estimate.validation.js";

import {
    startAppointment,
} from "./appointment-start.controller.js";

import {
    startAppointmentSchema,
} from "./appointment-start.validation.js";

import {
    estimateAdditionalAppointmentServices,
    confirmAdditionalServices,
} from "./appointment-additional.controller.js";

import {
    additionalEstimateSchema,
    confirmAdditionalServicesSchema,
} from "./appointment-additional.validation.js";

import careRecordRoutes
    from "../care-record/care-record.route.js";

import {
    readyForPickup,
} from "./appointment-ready.controller.js";

import {
    readyForPickupSchema,
} from "./appointment-ready.validation.js";

import {
    emergencyReassign,
} from "./appointment-emergency.controller.js";

import {
    emergencyReassignSchema,
} from "./appointment-emergency.validation.js";

import {
    completeAppointmentSchema,
} from "./appointment-complete.validation.js";

import * as reviewController from "../review/review.controller.js";

import {
    createReviewSchema,
} from "../review/review.validation.js";

import * as completeController
    from "./appointment-complete.controller.js";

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

// AP05 - Khách hàng xem danh sách lịch hẹn của mình.
router.get(
    "/me",
    authenticate,
    authorize(USER_ROLES.CUSTOMER),
    validate(personalAppointmentsSchema),
    getAppointments
);

// AP06 - Nhân viên xem danh sách lịch hẹn được phân công.
router.get(
    "/assigned",
    authenticate,
    authorize(USER_ROLES.STAFF),
    validate(personalAppointmentsSchema),
    getAppointments
);

// AP07 - Quản trị viên xem toàn bộ lịch hẹn.
router.get(
    "/",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(adminAppointmentsSchema),
    getAppointments
);

// AP08 - Xem chi tiết lịch hẹn theo phạm vi quyền.
router.get(
    "/:id",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    validate(appointmentDetailSchema),
    getAppointmentDetail
);

// AP09 - ADMIN xác nhận lịch hẹn đang chờ duyệt.
router.patch(
    "/:id/confirm",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(confirmAppointmentSchema),
    confirmAppointment
);

// AP10 - ADMIN từ chối lịch hẹn đang chờ duyệt.
router.patch(
    "/:id/reject",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(rejectAppointmentSchema),
    rejectAppointment
);

// AP11 - CUSTOMER hủy lịch của mình hoặc ADMIN hủy lịch cho khách.
router.patch(
    "/:id/cancel",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),
    validate(cancelAppointmentSchema),
    cancelAppointment
);

// AP12 - Tìm giờ trống để thay đổi lịch hẹn.
router.get(
    "/:id/reschedule-times",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),
    validate(rescheduleTimesSchema),
    getRescheduleTimes
);

// AP13 - Thực hiện thay đổi ngày giờ lịch hẹn.
router.patch(
    "/:id/reschedule",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),
    validate(rescheduleSchema),
    rescheduleAppointment
);

// AP14 - ADMIN xem nhân viên có thể nhận thay lịch hẹn.
router.get(
    "/:id/reassignment-options",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(reassignmentOptionsSchema),
    getReassignmentOptions
);

// AP15 - ADMIN điều chuyển nhân viên phụ trách lịch hẹn.
router.patch(
    "/:id/reassign",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(reassignSchema),
    reassignAppointment
);

// AP16 - Đánh dấu khách không đến sau thời gian chờ.
router.patch(
    "/:id/no-show",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),

    validate(noShowAppointmentSchema),

    markNoShow
);

// AP17 - Xác nhận khách hàng đã đến cửa hàng.
router.patch(
    "/:id/arrival",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(arrivalAppointmentSchema),
    markArrival
);

// AP18 - Tiếp nhận thú cưng tại cửa hàng.
router.patch(
    "/:id/check-in",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(checkInAppointmentSchema),
    checkInAppointment
);

// AP19 - Báo giá lại trước khi tiếp nhận thú cưng.
router.post(
    "/:id/re-estimate",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(reEstimateAppointmentSchema),
    reEstimateAppointment
);

// AP20 - Xác nhận điều chỉnh báo giá và tiếp nhận thú cưng.
router.post(
    "/:id/check-in-with-adjustment",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(confirmAdjustedCheckInSchema),
    confirmAdjustedCheckIn
);

// AP21 - Nhân viên bắt đầu chăm sóc thú cưng.
router.patch(
    "/:id/start",
    authenticate,
    authorize(USER_ROLES.STAFF),
    validate(startAppointmentSchema),
    startAppointment
);

// AP22 - Báo giá dịch vụ phát sinh.
router.post(
    "/:id/additional-services/estimate",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(additionalEstimateSchema),
    estimateAdditionalAppointmentServices
);

// AP23 - Xác nhận bổ sung dịch vụ phát sinh.
router.post(
    "/:id/additional-services",
    authenticate,
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(confirmAdditionalServicesSchema),
    confirmAdditionalServices
);

// AP24 - Hoàn thành chăm sóc và lập hóa đơn.
router.patch(
    "/:id/ready-for-pickup",
    authenticate,
    authorize(USER_ROLES.STAFF),
    validate(readyForPickupSchema),
    readyForPickup
);

// AP26 - Xác nhận đã bàn giao thú cưng cho khách hàng
// ADMIN hoặc STAFF đang phụ trách lịch hẹn
router.patch(
    "/:id/complete",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),

    validate(completeAppointmentSchema),

    completeController.completeAppointment
);

// AP25 - Bàn giao lịch khi tài khoản nhân viên bị khóa.
router.patch(
    "/:id/emergency-reassign",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(emergencyReassignSchema),
    emergencyReassign
);

// Quản lý nhật ký chăm sóc thuộc từng lịch hẹn.
router.use(
    "/:id/care-records",
    authenticate,
    careRecordRoutes
);

// RV01 - Khách hàng đánh giá lịch hẹn đã hoàn thành
router.post(
    "/:appointmentId/review",
    authenticate,
    authorize(USER_ROLES.CUSTOMER),
    validate(createReviewSchema),
    reviewController.createReview
);

export default router;