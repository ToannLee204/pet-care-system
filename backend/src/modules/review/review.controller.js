import { HTTP_STATUS } from "../../constants/http-status.constant.js";

import { sendSuccess } from "../../utils/api-response.util.js";

import * as reviewService from "./review.service.js";

// RV01 - Tiếp nhận yêu cầu gửi đánh giá của khách hàng
export async function createReview(req, res) {
    // Lấy mã tài khoản từ middleware xác thực
    const userId = req.user.id;

    // Lấy dữ liệu đã được kiểm tra và chuẩn hóa
    const { appointmentId } = req.validated.params;
    const { rating, comment } = req.validated.body;

    // Thực hiện nghiệp vụ tạo đánh giá
    const review = await reviewService.createReview(
        userId,
        appointmentId,
        {
            rating,
            comment,
        }
    );

    // Không cho phép lưu bộ nhớ đệm dữ liệu cá nhân
    res.set("Cache-Control", "private, no-store");

    // Trả kết quả tạo đánh giá thành công
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,
        message: "Gửi đánh giá thành công",
        data: review,
    });
}

// RV02 - Xử lý yêu cầu xem danh sách đánh giá cá nhân
export async function getMyReviews(req, res) {
    // Lấy mã tài khoản từ middleware xác thực
    const userId = req.user.id;

    // Lấy bộ lọc và thông tin phân trang đã được kiểm tra
    const query = req.validated.query;

    // Truy vấn danh sách đánh giá của tài khoản hiện tại
    const result = await reviewService.getMyReviews(
        userId,
        query
    );

    // Không lưu bộ nhớ đệm dữ liệu cá nhân
    res.set("Cache-Control", "private, no-store");

    // Trả danh sách đánh giá và thông tin phân trang
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy danh sách đánh giá của tôi thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// RV03 - Xử lý yêu cầu xem danh sách đánh giá công khai
export async function getPublicReviews(req, res) {
    // Lấy bộ lọc và thông tin phân trang đã được kiểm tra
    const query = req.validated.query;

    // Truy vấn danh sách đánh giá công khai
    const result = await reviewService.getPublicReviews(
        query
    );

    // Tránh hiển thị lại đánh giá đã bị quản trị viên ẩn
    res.set("Cache-Control", "no-store");

    // Trả danh sách đánh giá và thông tin phân trang
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy danh sách đánh giá công khai thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// RV04 - Xử lý yêu cầu lấy danh sách đánh giá của Admin
export async function getAllReviews(req, res) {
    // Lấy các điều kiện lọc và phân trang đã được kiểm tra
    const query = req.validated.query;

    // Truy vấn danh sách đánh giá
    const result = await reviewService.getAllReviews(
        query
    );

    // Không lưu bộ nhớ đệm dữ liệu quản trị
    res.set("Cache-Control", "private, no-store");

    // Trả danh sách đánh giá và thông tin phân trang
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy danh sách đánh giá thành công",
        data: result.data,
        pagination: result.pagination,
    });
}

// RV05 - Xử lý yêu cầu xem chi tiết đánh giá của Admin
export async function getReviewDetail(req, res) {
    // Lấy mã đánh giá đã được kiểm tra
    const { reviewId } = req.validated.params;

    // Truy vấn thông tin chi tiết đánh giá
    const review =
        await reviewService.getReviewDetail(
            reviewId
        );

    // Không lưu bộ nhớ đệm dữ liệu quản trị
    res.set("Cache-Control", "private, no-store");

    // Trả thông tin chi tiết đánh giá
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Lấy chi tiết đánh giá thành công",
        data: review,
    });
}

// RV06 - Xử lý yêu cầu phản hồi đánh giá của Admin
export async function replyReview(req, res) {
    // Lấy mã tài khoản quản trị viên đang đăng nhập
    const userId = req.user.id;

    // Lấy mã đánh giá và nội dung phản hồi đã được kiểm tra
    const { reviewId } = req.validated.params;
    const { reply } = req.validated.body;

    // Thực hiện nghiệp vụ phản hồi đánh giá
    const review = await reviewService.replyReview(
        userId,
        reviewId,
        {
            reply,
        }
    );

    // Không lưu bộ nhớ đệm dữ liệu quản trị
    res.set("Cache-Control", "private, no-store");

    // Trả thông tin đánh giá sau khi phản hồi
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: "Phản hồi đánh giá thành công",
        data: review,
    });
}

// RV07 - Xử lý yêu cầu ẩn hoặc hiện đánh giá của Admin
export async function updateReviewVisibility(req, res) {
    // Lấy mã tài khoản quản trị viên đang đăng nhập
    const userId = req.user.id;

    // Lấy mã đánh giá và trạng thái hiển thị đã được kiểm tra
    const { reviewId } = req.validated.params;
    const { isVisible } = req.validated.body;

    // Thực hiện nghiệp vụ thay đổi trạng thái hiển thị
    const review =
        await reviewService.updateReviewVisibility(
            userId,
            reviewId,
            {
                isVisible,
            }
        );

    // Không lưu bộ nhớ đệm dữ liệu quản trị
    res.set("Cache-Control", "private, no-store");

    // Trả thông báo theo trạng thái hiển thị hiện tại
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.OK,
        message: review.isVisible
            ? "Đánh giá đang được hiển thị công khai"
            : "Đánh giá đang được ẩn",
        data: review,
    });
}