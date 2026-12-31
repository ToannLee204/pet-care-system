import { Router } from "express";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    authorize,
} from "../../middlewares/authorize.middleware.js";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import {
    uploadSingleImage,
} from "../../middlewares/upload.middleware.js";

import {
    createCareImageSchema,
    getCareImageSchema,
} from "./care-image.validation.js";

import {
    createCareImage,
    getCareImage,
} from "./care-image.controller.js";

// Kế thừa tham số lịch hẹn và nhật ký từ router cha.
const router = Router({
    mergeParams: true,
});

// CI01 - Nhân viên tải ảnh chăm sóc.
router.post(
    "/",
    authorize(USER_ROLES.STAFF),
    validate(createCareImageSchema),
    uploadSingleImage("image"),
    createCareImage
);

// CI02 - Xem hình ảnh theo phạm vi quyền.
router.get(
    "/:imageId",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    validate(getCareImageSchema),
    getCareImage
);

export default router;