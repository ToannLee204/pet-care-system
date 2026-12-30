import {
    HTTP_STATUS,
} from "../../constants/http-status.constant.js";

import {
    BOOKING_SOURCES,
} from "../../constants/appointment.constant.js";

import {
    USER_ROLES,
} from "../../constants/user.constant.js";

import {
    getStaffPetReception,
} from "../../middlewares/pet-reception.middleware.js";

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

// Xử lý chung nghiệp vụ đặt lịch hộ khách hàng.
async function createForCustomer(
    req,
    res,
    source
) {
    // Không lưu bộ nhớ đệm thông tin lịch hẹn.
    res.set(
        "Cache-Control",
        "private, no-store"
    );

    // Nhân viên phải có phiên tiếp nhận khách hàng hợp lệ.
    const reception =
        req.user.role === USER_ROLES.STAFF
            ? await getStaffPetReception(req)
            : null;

    // Gọi transaction tạo lịch hẹn.
    const data = await createAppointment(
        req.user,

        req.validated.body,

        source,

        reception
    );

    return sendSuccess(res, {
        statusCode: HTTP_STATUS.CREATED,

        message: "Đã tạo và xác nhận lịch hẹn.",

        data: {
            ...data,

            bookingSource: source,
        },
    });
}


// AP03 - Tạo lịch tại quầy cho khách hàng.
export async function createWalkInAppointment(
    req,
    res
) {
    return createForCustomer(
        req,

        res,

        BOOKING_SOURCES.WALK_IN
    );
}


// AP04 - Tạo lịch qua điện thoại cho khách hàng.
export async function createPhoneAppointment(
    req,
    res
) {
    return createForCustomer(
        req,

        res,

        BOOKING_SOURCES.PHONE
    );
}