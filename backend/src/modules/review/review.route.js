import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";

import { authorize } from "../../middlewares/authorize.middleware.js";

import { validate } from "../../middlewares/validate.middleware.js";

import { USER_ROLES } from "../../constants/user.constant.js";

import {
    getMyReviewsSchema,
    getAllReviewsSchema,
    getReviewDetailSchema,
    replyReviewSchema,
    updateReviewVisibilitySchema,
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

// RV04 - Admin xem danh sách toàn bộ đánh giá
router.get(
    "/",
    authorize(USER_ROLES.ADMIN),
    validate(getAllReviewsSchema),
    reviewController.getAllReviews
);

// RV05 - Admin xem chi tiết một đánh giá
router.get(
    "/:reviewId",
    authorize(USER_ROLES.ADMIN),
    validate(getReviewDetailSchema),
    reviewController.getReviewDetail
);

// RV06 - Admin phản hồi đánh giá của khách hàng
router.patch(
    "/:reviewId/reply",
    authorize(USER_ROLES.ADMIN),
    validate(replyReviewSchema),
    reviewController.replyReview
);

// RV07 - Admin ẩn hoặc hiện đánh giá của khách hàng
router.patch(
    "/:reviewId/visibility",
    authorize(USER_ROLES.ADMIN),
    validate(updateReviewVisibilitySchema),
    reviewController.updateReviewVisibility
);

export default router;