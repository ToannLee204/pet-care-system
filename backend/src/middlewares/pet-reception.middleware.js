import { createHash } from "node:crypto";

import { USER_ROLES } from "../constants/user.constant.js";
import { HTTP_STATUS } from "../constants/http-status.constant.js";

import { AppError } from "../errors/app.error.js";

// Lưu thông tin khách hàng đang được nhân viên tiếp nhận
const receptions = new Map();

// Quy định thời gian tiếp nhận khách hàng là 10 phút
const RECEPTION_TTL_MS = 10 * 60 * 1000;

// Tạo khóa nhận diện từ Access Token hiện tại
function getReceptionKey(req) {

    // Lấy Access Token từ Authorization Header đã được xác thực
    const token = req.get("authorization")?.trim().split(/\s+/)[1];

    // Kiểm tra sự tồn tại của Access Token
    if (!token) {
        throw new AppError(
            "Thiếu thông tin đăng nhập.",
            HTTP_STATUS.UNAUTHORIZED
        );
    }

    // Băm token để không lưu trực tiếp Access Token trong bộ nhớ đệm
    return createHash("sha256")
        .update(token)
        .digest("hex");
}

// Ghi nhận khách hàng vừa được nhân viên tra cứu hoặc tạo thành công
export function rememberPetReception(req, customerId) {

    // Chỉ áp dụng giới hạn tiếp nhận đối với nhân viên
    if (req.user.role !== USER_ROLES.STAFF) {
        return;
    }

    // Xác định khóa của lượt đăng nhập hiện tại
    const key = getReceptionKey(req);

    // Kiểm tra thông tin tiếp nhận trước đó
    const previous = receptions.get(key);

    // Hủy bộ đếm thời gian của lượt tiếp nhận cũ
    if (previous) {
        clearTimeout(previous.timer);
    }

    // Khởi tạo thông tin khách hàng đang được tiếp nhận
    const entry = {
        staffId: req.user.id,
        customerId,
        expiresAt: Date.now() + RECEPTION_TTL_MS
    };

    // Tự động xóa thông tin tiếp nhận khi hết thời hạn
    entry.timer = setTimeout(() => {

        // Tránh xóa nhầm lượt tiếp nhận mới của nhân viên
        if (receptions.get(key) === entry) {
            receptions.delete(key);
        }

    }, RECEPTION_TTL_MS);

    // Không để bộ đếm thời gian ngăn tiến trình Node.js kết thúc
    entry.timer.unref();

    // Lưu thông tin tiếp nhận mới
    receptions.set(key, entry);
}

// Kiểm tra quyền tiếp nhận thú cưng của Admin và nhân viên
export function requirePetReception(req, res, next) {

    // Admin được phép quản lý thú cưng của mọi khách hàng
    if (req.user.role === USER_ROLES.ADMIN) {
        return next();
    }

    // Lấy thông tin tiếp nhận của nhân viên hiện tại
    const entry = receptions.get(getReceptionKey(req));

    // Kiểm tra vai trò, tài khoản, mã khách hàng và thời hạn tiếp nhận
    if (
        req.user.role !== USER_ROLES.STAFF ||
        !entry ||
        entry.staffId !== req.user.id ||
        entry.customerId !== req.validated.params.customerId ||
        Date.now() >= entry.expiresAt
    ) {
        throw new AppError(
            "Vui lòng tra cứu lại đúng khách hàng trước khi tiếp nhận thú cưng.",
            HTTP_STATUS.FORBIDDEN
        );
    }

    // Cho phép tiếp tục xử lý yêu cầu
    return next();
}