import express from "express";
import cors from "cors";

import corsOptions from "./config/cors.js";
import routes from "./routes/index.js";

import { errorHandler } from "./middlewares/error.middleware.js";
import { notFoundHandler } from "./middlewares/not-found.middleware.js";

import { fileURLToPath } from "node:url";

import {
    serveCategoryImage
} from "./modules/service-category/service-category.controller.js";

import {
    SERVICE_TYPES
} from "./constants/service.constant.js";

import {
    serveServiceImage
} from "./modules/service/service.controller.js";

const app = express();

// Cấu hình CORS
app.use(cors(corsOptions));

// Cấu hình truy cập ảnh đại diện
const avatarDirectory = fileURLToPath(
    new URL("../uploads/avatars/", import.meta.url)
);

app.use(
    "/uploads/avatars",
    express.static(avatarDirectory, {
        index: false,
        dotfiles: "ignore",
    })
);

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

// Phục vụ ảnh của danh mục dịch vụ đang hoạt động.
app.get(
    "/uploads/service-categories/:fileName",
    serveCategoryImage
);

// Phục vụ ảnh công khai của dịch vụ đơn.
app.get(
    "/uploads/services/:fileName",
    serveServiceImage(SERVICE_TYPES.SINGLE)
);

// Phục vụ ảnh công khai của combo.
app.get(
    "/uploads/combos/:fileName",
    serveServiceImage(SERVICE_TYPES.COMBO)
);

// Đăng ký routes
app.use("/api/v1", routes);

// Xử lý API không tồn tại
app.use(notFoundHandler);

// Xử lý lỗi chung
app.use(errorHandler);

export default app;