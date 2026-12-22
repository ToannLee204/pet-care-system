import express from "express";
import cors from "cors";

import corsOptions from "./config/cors.js";
import routes from "./routes/index.js";

const app = express();

// Cấu hình CORS
app.use(cors(corsOptions));

// Đọc dữ liệu JSON
app.use(express.json({ limit: "10mb" }));

// Đọc dữ liệu form
app.use(express.urlencoded({
    extended: true,
    limit: "10mb",
}));

// API mặc định
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to Pet Care Service Management System",
        version: "1.0.0",
    });
});

// Đăng ký routes
app.use("/api/v1", routes);

// Xử lý API không tồn tại
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API không tồn tại",
    });
});

// Xử lý lỗi chung
app.use((err, req, res, next) => {
    console.error(err);

    const statusCode = err.status || 500;

    res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? "Đã xảy ra lỗi máy chủ"
            : "Yêu cầu không hợp lệ",
    });
});

export default app;