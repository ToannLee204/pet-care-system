import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    createMyPetSchema,
    getPetsSchema,
    getPetByIdSchema,
    updatePetSchema,
    updatePetReceptionSchema,
    deletePetSchema
} from "./pet.validation.js";

import {
    getPetCareHistory,
} from "../care-record/care-record.controller.js";

import {
    getPetCareHistorySchema,
} from "../care-record/care-record.validation.js";

import * as petController from "./pet.controller.js";

import {
    uploadSingleImage
} from "../../middlewares/upload.middleware.js";

// Khởi tạo router quản lý hồ sơ thú cưng
const router = Router();

// Yêu cầu xác thực đối với toàn bộ API quản lý hồ sơ thú cưng
router.use(authenticate);

// Khách hàng thêm thú cưng thuộc quyền sở hữu của mình
router.post(
    "/me",
    authorize(USER_ROLES.CUSTOMER),
    validate(createMyPetSchema),
    petController.createMyPet
);

// Khách hàng xem danh sách thú cưng của mình
router.get(
    "/me",
    authorize(USER_ROLES.CUSTOMER),
    petController.getMyPets
);

// Admin xem danh sách thú cưng toàn hệ thống
router.get(
    "/",
    authorize(USER_ROLES.ADMIN),
    validate(getPetsSchema),
    petController.getPets
);

// CR04 - Xem lịch sử chăm sóc của thú cưng.
router.get(
    "/:id/care-history",
    authenticate,
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.STAFF,
        USER_ROLES.CUSTOMER
    ),
    validate(getPetCareHistorySchema),
    getPetCareHistory
);

// Admin và khách hàng xem chi tiết thú cưng theo phạm vi được phép
router.get(
    "/:id",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),
    validate(getPetByIdSchema),
    petController.getPetById
);

// Nhân viên cập nhật thông tin thú cưng trong quá trình tiếp nhận
router.patch(
    "/:id/reception",
    authorize(USER_ROLES.STAFF),
    validate(updatePetReceptionSchema),
    petController.updatePetReception
);

// Admin và khách hàng cập nhật hồ sơ thú cưng theo phạm vi được phép
router.patch(
    "/:id",
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),
    validate(updatePetSchema),
    petController.updatePet
);

// Khai báo các chức năng quản lý ảnh đại diện của thú cưng
router.route("/:id/image")

    // Kiểm tra vai trò và mã thú cưng cho cả ba chức năng
    .all(
        authorize(
            USER_ROLES.ADMIN,
            USER_ROLES.CUSTOMER
        ),
        validate(getPetByIdSchema)
    )

    // Xem ảnh đại diện của thú cưng
    .get(
        petController.getPetImage
    )

    // Upload hoặc thay đổi ảnh đại diện của thú cưng
    .patch(
        uploadSingleImage("image"),
        petController.updatePetImage
    )

    // Xóa ảnh đại diện của thú cưng
    .delete(
        petController.deletePetImage
    );

    // Admin và khách hàng được phép xóa mềm hồ sơ thú cưng
router.delete(
    "/:id",

    // Kiểm tra vai trò được phép thực hiện
    authorize(
        USER_ROLES.ADMIN,
        USER_ROLES.CUSTOMER
    ),

    // Kiểm tra dữ liệu đầu vào
    validate(deletePetSchema),

    // Xử lý yêu cầu xóa hồ sơ
    petController.deletePet
);

export default router;