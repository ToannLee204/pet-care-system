import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";

import { authorize } from "../../middlewares/authorize.middleware.js";

import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    getMyReviewsSchema,
} from "./review.validation.js";

import * as reviewController from "./review.controller.js";

const router = Router();

// Yêu cầu đăng nhập đối với các API đánh giá nội bộ
router.use(authenticate);

// RV02 - Khách hàng xem danh sách đánh giá của mình
router.get(
    "/me",
    authorize(USER_ROLES.CUSTOMER),
    validate(getMyReviewsSchema),
    reviewController.getMyReviews
);

export default router;