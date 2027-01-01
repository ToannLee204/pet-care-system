import { Router } from "express";

import {
    validate,
} from "../../middlewares/validate.middleware.js";

import * as schema from "./public.validation.js";

import * as controller from "./public.controller.js";

import * as reviewController from "../review/review.controller.js";

import {
    getPublicReviewsSchema,
} from "../review/review.validation.js";

const router = Router();

// PU01 - Xem danh mục dịch vụ công khai
router.get(
    "/service-categories",
    validate(schema.categories),
    controller.categories
);

// PU02 - Xem danh sách dịch vụ đơn và combo
router.get(
    "/services",
    validate(schema.services),
    controller.services
);

// PU03 - Xem chi tiết dịch vụ hoặc combo
router.get(
    "/services/:id",
    validate(schema.detail),
    controller.detail
);

// PU04 - Xem bảng giá công khai của dịch vụ
router.get(
    "/services/:id/prices",
    validate(schema.prices),
    controller.prices
);

// RV03 - Xem danh sách đánh giá công khai của cửa hàng
router.get(
    "/reviews",
    validate(getPublicReviewsSchema),
    reviewController.getPublicReviews
);

export default router;