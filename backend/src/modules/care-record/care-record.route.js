import { Router } from "express";

import {
    authorize,
} from "../../middlewares/authorize.middleware.js";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    createCareRecordSchema,
    updateCareRecordSchema,
    getAppointmentCareRecordsSchema,
} from "./care-record.validation.js";

import {
    createCareRecord,
    updateCareRecord,
    getAppointmentCareRecords,
} from "./care-record.controller.js";

import careImageRoutes
    from "../care-image/care-image.route.js";

// Kế thừa tham số id lịch hẹn từ router cha.
const router = Router({
    mergeParams: true,
});

// CR01 - Thêm nhật ký chăm sóc.
router.post(
    "/",
    authorize(USER_ROLES.STAFF),
    validate(createCareRecordSchema),
    createCareRecord
);

// CR02 - Sửa nhật ký chăm sóc.
router.patch(
    "/:recordId",
    authorize(USER_ROLES.STAFF),
    validate(updateCareRecordSchema),
    updateCareRecord
);

// CR03 - Xem nhật ký chăm sóc của một lịch hẹn.
router.get(
    "/",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    validate(getAppointmentCareRecordsSchema),
    getAppointmentCareRecords
);

// Quản lý hình ảnh của từng nhật ký chăm sóc.
router.use(
    "/:recordId/images",
    careImageRoutes
);

export default router;