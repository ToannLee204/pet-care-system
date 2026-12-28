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

export default router;