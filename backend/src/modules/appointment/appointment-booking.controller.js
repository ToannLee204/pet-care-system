import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    BOOKING_SOURCES,
} from "../../constants/appointment.constant.js";

import {
    sendSuccess,
} from "../../utils/api-response.util.js";

import {
    createAppointment,
} from "./appointment-booking.service.js";


// Tạo yêu cầu đặt lịch online cho khách hàng đang đăng nhập.
export async function createOnlineAppointment(req, res) {
    // Không lưu bộ nhớ đệm đối với thông tin đặt lịch cá nhân.
    res.set(
        "Cache-Control",
        "private, no-store"
    );

    // Nguồn đặt lịch do Backend xác định.
    const data = await createAppointment(
        req.user,

        req.validated.body,

        BOOKING_SOURCES.ONLINE
    );

    // Chỉ trả kết quả sau khi transaction tạo lịch thành công.
    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,

        message:
            "Đã nhận yêu cầu đặt lịch. Vui lòng chờ cửa hàng xác nhận.",

        data,
    });
}