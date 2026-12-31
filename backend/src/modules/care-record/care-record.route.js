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
} from "./care-record.validation.js";

import {
    createCareRecord,
    updateCareRecord,
} from "./care-record.controller.js";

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

export default router;