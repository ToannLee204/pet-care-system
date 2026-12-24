import { Router } from "express";
import { USER_ROLES } from "../../constants/user.constant.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import * as customerController from "./customer.controller.js";
import { lookupCustomerSchema } from "./customer.validation.js";

const router = Router();

// Yêu cầu đăng nhập đối với toàn bộ API của module Customer
router.use(authenticate);

router.get(
    "/lookup",
    authorize(USER_ROLES.ADMIN, USER_ROLES.STAFF),
    validate(lookupCustomerSchema),
    customerController.lookupCustomer
);

export default router;