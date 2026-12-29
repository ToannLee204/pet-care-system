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

import {
    estimateSchema,
} from "./service-estimate.validation.js";

import {
    estimateServices,
} from "./service-estimate.controller.js";

import * as schema from "./service.validation.js";

import * as controller from "./service.controller.js";

import * as comboController
    from "../combo-service/combo-service.controller.js";

import * as comboSchema
    from "../combo-service/combo-service.validation.js";

import * as priceSchema from "../service-price/service-price.validation.js";

import * as priceController from "../service-price/service-price.controller.js";

const router = Router();

// ES01 - Tính giá và thời lượng dịch vụ theo thú cưng
router.post(
    "/estimate",

    authenticate,

    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),

    validate(estimateSchema),

    estimateServices
);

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

// CB01 - Admin thay thế danh sách dịch vụ thành phần của combo.
router.put(
    "/:id/components",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(comboSchema.replaceComboComponentsSchema),
    comboController.replaceComboComponents
);

// SP01 - Tạo mức giá cho dịch vụ đơn hoặc combo
router.post(
    "/:serviceId/prices",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(priceSchema.createServicePriceSchema),
    priceController.createPrice
);

// SP02 - Lấy danh sách mức giá của dịch vụ
router.get(
    "/:serviceId/prices",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(priceSchema.listPricesSchema),
    priceController.listPrices
);

export default router;