import { Router } from "express";
import { USER_ROLES } from "../../constants/user.constant.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import * as customerController from "./customer.controller.js";
import {
    lookupCustomerSchema,
    createCustomerSchema,
    getCustomersSchema,
    getCustomerByIdSchema,
    updateCustomerSchema,
    updateMyProfileSchema,
} from "./customer.validation.js";

import * as petController from "../pet/pet.controller.js";

import {
    getCustomerPetsSchema,
    createCustomerPetSchema
} from "../pet/pet.validation.js";

import {
    requirePetReception
} from "../../middlewares/pet-reception.middleware.js";

const router = Router();

// Yêu cầu đăng nhập đối với toàn bộ API của module Customer
router.use(authenticate);

router.get(
    "/lookup",
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(lookupCustomerSchema),
    customerController.lookupCustomer
);

// Tạo hồ sơ khách hàng tại quầy hoặc qua điện thoại
router.post(
    "/",
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(createCustomerSchema),
    customerController.createCustomer
);

// Chỉ Admin được xem danh sách, tìm kiếm và phân trang khách hàng
router.get(
    "/",
    authorize(USER_ROLES.ADMIN),
    validate(getCustomersSchema),
    customerController.getCustomers
);

// Admin và nhân viên xem danh sách thú cưng của khách hàng đang tiếp nhận
router.get(
    "/:customerId/pets",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),
    validate(getCustomerPetsSchema),
    requirePetReception,
    petController.getCustomerPets
);

// Admin và nhân viên thêm thú cưng cho khách hàng đang tiếp nhận
router.post(
    "/:customerId/pets",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF
    ),
    validate(createCustomerPetSchema),
    requirePetReception,
    petController.createCustomerPet
);

// Chỉ Admin được xem chi tiết hồ sơ khách hàng theo ID
router.get(
    "/:id",
    authorize(USER_ROLES.ADMIN),
    validate(getCustomerByIdSchema),
    customerController.getCustomerById
);

// Khách hàng tự cập nhật hồ sơ cá nhân
router.patch(
    "/me",
    authorize(USER_ROLES.CUSTOMER),
    validate(updateMyProfileSchema),
    customerController.updateMyProfile
);

// Chỉ Admin được cập nhật thông tin và ghi chú nội bộ của khách hàng
router.patch(
    "/:id",
    authorize(USER_ROLES.ADMIN),
    validate(updateCustomerSchema),
    customerController.updateCustomer
);


export default router;