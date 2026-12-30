import app from "./app.js";
import env from "./config/environment.js";
import { connectDatabase } from "./config/database.js";
import "./models/index.js";
import "./config/auth.js";
import {
    sequelize as appDatabase,
} from "./models/index.js";

import {
    startAppointmentExpiryJob,
    stopAppointmentExpiryJob,
} from "./modules/appointment/appointment-expiry.job.js";

// Gắn tác vụ tự động vào vòng đời HTTP server.
function bindServerLifecycle(server) {
    let closing = false;

    // Dừng nhận request, chờ tác vụ nền và đóng kết nối database.
    async function shutdown() {
        // Ngăn thực hiện quá trình tắt server nhiều lần.
        if (closing) {
            return;
        }

        closing = true;

        // Ngăn khởi động tác vụ nếu server đang được tắt.
        server.off(
            "listening",
            startAppointmentExpiryJob
        );

        process.off(
            "SIGINT",
            shutdown
        );

        process.off(
            "SIGTERM",
            shutdown
        );

        try {
            // Ngừng nhận request mới và chờ request hiện tại hoàn thành.
            const httpDone = server.listening
                ? new Promise(
                    (resolve) => server.close(resolve)
                )
                : Promise.resolve();

            // Chờ HTTP server và tác vụ nền cùng kết thúc.
            await Promise.all([
                httpDone,

                stopAppointmentExpiryJob(),
            ]);

            // Chỉ đóng database sau khi không còn tác vụ sử dụng.
            await appDatabase.close();

            console.info(
                "Đã dừng backend"
            );
        } catch (error) {
            console.error(
                "Lỗi khi dừng backend",
                {
                    name: error.name,
                }
            );

            process.exitCode = 1;
        }
    }

    // Chỉ bật tác vụ sau khi server mở cổng thành công.
    server.once(
        "listening",
        startAppointmentExpiryJob
    );

    // Xử lý trường hợp HTTP server được đóng trực tiếp.
    server.once(
        "close",
        shutdown
    );

    // Xử lý khi người dùng nhấn Ctrl + C.
    process.once(
        "SIGINT",
        shutdown
    );

    // Xử lý khi hệ điều hành yêu cầu dừng tiến trình.
    process.once(
        "SIGTERM",
        shutdown
    );
}

const startServer = async () => {
    try {
        // Kết nối database
        await connectDatabase();

        // Khởi chạy server
        const server = app.listen(env.PORT, () => {
            console.log("====================================");
            console.log("Pet Care Service Management System");
            console.log(`Environment: ${env.NODE_ENV}`);
            console.log(`Server: http://localhost:${env.PORT}`);
            console.log(`API: http://localhost:${env.PORT}/api/v1`);
            console.log("====================================");
        });

        bindServerLifecycle(server);

        server.on("error", (error) => {
            console.error("Server startup failed:", error.message);
            process.exit(1);
        });
    } catch (error) {
        console.error("Unable to start server:", error.message);
        process.exit(1);
    }
};

startServer();