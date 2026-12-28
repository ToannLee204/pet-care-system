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

import {
    uploadSingleImage
} from "../../middlewares/upload.middleware.js";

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

// SV02 - Admin xem danh sách, tìm kiếm, lọc và phân trang dịch vụ.
router.get(
    "/",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.getServicesSchema),
    controller.getServices
);

// SV03 - Admin xem thông tin chi tiết dịch vụ hoặc combo.
router.get(
    "/:id",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.getServiceByIdSchema),
    controller.getServiceById
);

// SV04 - Admin cập nhật thông tin dịch vụ.
router.patch(
    "/:id",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.updateServiceSchema),
    controller.updateService
);

// SV05 - Admin thay đổi trạng thái dịch vụ.
router.patch(
    "/:id/status",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.changeServiceStatusSchema),
    controller.changeServiceStatus
);

// SV06 - Admin thêm hoặc thay thế ảnh dịch vụ đơn và combo.
router.patch(
    "/:id/image",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.getServiceByIdSchema),
    uploadSingleImage("image"),
    controller.uploadServiceImage
);

// SV07 - Admin xóa ảnh dịch vụ đơn và combo.
router.delete(
    "/:id/image",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.deleteServiceSchema),
    controller.deleteServiceImage
);

// SV08 - Admin xóa mềm dịch vụ.
router.delete(
    "/:id",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(schema.deleteServiceSchema),
    controller.deleteService
);

export default router;