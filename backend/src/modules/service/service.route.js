import {
    Router
} from "express";

import {
    USER_ROLES
} from "../../constants/user.constant.js";

import {
    authenticate
} from "../../middlewares/auth.middleware.js";

import {
    authorize
} from "../../middlewares/authorize.middleware.js";

import {
    validate
} from "../../middlewares/validate.middleware.js";

import * as schema from "./service.validation.js";

import * as controller from "./service.controller.js";

const router = Router();

// SV01 - Admin tạo dịch vụ đơn.
router.post(
    "/",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.createServiceSchema),
    controller.createService
);

export default router;