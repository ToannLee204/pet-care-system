import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    getBreedOptionsSchema,
    getBreedsSchema,
    createBreedSchema,
    updateBreedSchema,
    changeBreedStatusSchema
} from "./breed.validation.js";

import * as breedController from "./breed.controller.js";

// Khởi tạo router quản lý giống thú cưng
const router = Router();

// Lấy danh sách giống theo loại thú cưng để sử dụng trên biểu mẫu
router.get(
    "/options",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    validate(getBreedOptionsSchema),
    breedController.getBreedOptions
);

// Lấy danh sách giống thú cưng dành riêng cho Admin
router.get(
    "/",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(getBreedsSchema),
    breedController.getBreeds
);

// Thêm mới giống thú cưng
router.post(
    "/",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(createBreedSchema),
    breedController.createBreed
);

// Cập nhật thông tin giống thú cưng
router.patch(
    "/:id",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(updateBreedSchema),
    breedController.updateBreed
);

// Thay đổi trạng thái hoạt động của giống thú cưng
router.patch(
    "/:id/status",
    authenticate,
    authorize(USER_ROLES.ADMIN),
    validate(changeBreedStatusSchema),
    breedController.changeBreedStatus
);

export default router;