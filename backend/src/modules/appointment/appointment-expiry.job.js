import cron from "node-cron";

import {
    sweepExpiredAppointments,
} from "./appointment-expiry.service.js";

// Tác vụ cron đang được đăng ký.
let task = null;

// Điều khiển yêu cầu dừng tác vụ.
let controller = null;

// Promise của lượt quét đang thực hiện.
let active = null;

// Thực hiện một lượt quét và ngăn các lượt chạy chồng nhau.
function tick() {
    // Không chạy khi tác vụ đã được yêu cầu dừng.
    if (
        !controller ||
        controller.signal.aborted
    ) {
        return;
    }

    // Nếu lượt trước chưa xong thì sử dụng lại Promise hiện tại.
    if (active) {
        return active;
    }

    // Thực hiện quét lịch hết hạn.
    active = sweepExpiredAppointments(
        controller.signal
    )
        .then((stats) => {
            // Chỉ ghi log khi thực sự có lịch cần xử lý.
            if (stats.scanned > 0) {
                console.info(
                    "Kết quả quét lịch hết hạn",
                    stats
                );
            }
        })
        .catch((error) => {
            // Tác vụ nền phải tự xử lý lỗi.
            console.error(
                "Không thể quét lịch hết hạn",
                {
                    name: error.name,

                    code: error.original?.code,
                }
            );
        })
        .finally(() => {
            // Cho phép lượt quét tiếp theo thực hiện.
            active = null;
        });

    return active;
}

// Khởi động tác vụ tự động xử lý lịch hết hạn.
export function startAppointmentExpiryJob() {
    // Ngăn đăng ký trùng trong cùng tiến trình.
    if (task) {
        return;
    }

    controller = new AbortController();

    // Quét định kỳ mỗi 15 giây.
    task = cron.schedule(
        "*/15 * * * * *",

        tick,

        {
            name: "appointment-expiry",

            timezone: "Asia/Ho_Chi_Minh",

            noOverlap: true,
        }
    );

    console.info(
        "Đã bật tác vụ quét lịch hết hạn"
    );

    // Xử lý ngay những lịch tồn đọng khi backend vừa khởi động.
    void tick();
}

// Dừng tác vụ và chờ giao dịch đang thực hiện hoàn thành.
export async function stopAppointmentExpiryJob() {
    if (!task) {
        return;
    }

    // Yêu cầu Service không xử lý thêm lịch mới.
    controller.abort();

    // Ngừng các lượt chạy theo lịch.
    task.stop();

    // Chờ lượt quét hiện tại kết thúc.
    await active;

    // Hủy đăng ký tác vụ.
    task.destroy();

    task = null;

    controller = null;
}

