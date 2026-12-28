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

import * as schema from "./service-category.validation.js";

import * as controller from "./service-category.controller.js";

const router = Router();

// Giới hạn toàn bộ chức năng quản lý danh mục cho Admin.
router.use(
    authenticate,
    authorize(USER_ROLES.ADMIN)
);

// SC01 - Tạo danh mục dịch vụ.
router.post(
    "/",
    validate(schema.createServiceCategorySchema),
    controller.createServiceCategory
);

// SC02 - Lấy danh sách, tìm kiếm, lọc và phân trang.
router.get(
    "/",
    validate(schema.getServiceCategoriesSchema),
    controller.getServiceCategories
);

// SC03 - Lấy thông tin chi tiết danh mục.
router.get(
    "/:id",
    validate(schema.getServiceCategoryByIdSchema),
    controller.getServiceCategoryById
);

// SC04 - Cập nhật tên và mô tả danh mục.
router.patch(
    "/:id",
    validate(schema.updateServiceCategorySchema),
    controller.updateServiceCategory
);

// SC05 - Thay đổi trạng thái danh mục dịch vụ.
router.patch(
    "/:id/status",
    validate(schema.changeServiceCategoryStatusSchema),
    controller.changeServiceCategoryStatus
);

// SC06 - Thêm hoặc thay thế ảnh danh mục dịch vụ.
router.patch(
    "/:id/image",
    validate(schema.getServiceCategoryByIdSchema),
    uploadSingleImage("image"),
    controller.uploadServiceCategoryImage
);

// SC07 - Xóa ảnh danh mục dịch vụ.
router.delete(
    "/:id/image",
    validate(schema.deleteServiceCategorySchema),
    controller.deleteServiceCategoryImage
);

// SC08 - Xóa mềm danh mục dịch vụ.
router.delete(
    "/:id",
    validate(schema.deleteServiceCategorySchema),
    controller.deleteServiceCategory
);

export default router;