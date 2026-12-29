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

import * as schema from "./service-price.validation.js";

import * as controller from "./service-price.controller.js";

const router = Router();

// Chỉ Admin được quản lý trực tiếp mức giá
router.use(
    authenticate,
    authorize(USER_ROLES.ADMIN)
);

// SP03 - Xem chi tiết mức giá
router.get(
    "/:id",
    validate(schema.getPriceSchema),
    controller.getPrice
);

// SP04 - Cập nhật điều kiện, giá và thời lượng
router.patch(
    "/:id",
    validate(schema.updatePriceSchema),
    controller.updatePrice
);

// SP05 - Thay đổi trạng thái mức giá
router.patch(
    "/:id/status",
    validate(schema.updatePriceStatusSchema),
    controller.updatePrice
);

export default router;