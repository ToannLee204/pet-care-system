import express from "express";
import { z } from "zod";

import { validate } from "../../src/middlewares/validate.middleware.js";
import { errorHandler } from "../../src/middlewares/error.middleware.js";
import { sendSuccess } from "../../src/utils/api-response.util.js";

// Schema chỉ dùng để minh họa cách kiểm tra ba nguồn dữ liệu của request.
// Đây không phải bộ quy tắc đầy đủ của API tạo hoặc sửa thú cưng.
const testSchema = z.object({
    params: z.strictObject({
        id: z.string()
            .regex(/^[1-9][0-9]{0,9}$/, "Mã thú cưng phải là số nguyên dương")
            .transform(Number)
            .pipe(z.number().max(4294967295, "Mã thú cưng vượt giới hạn")),
    }),
    query: z.strictObject({
        preview: z.enum(["true", "false"], {
            error: "preview chỉ nhận true hoặc false",
        }).transform((value) => value === "true").default(false),
    }),
    body: z.strictObject({
        name: z.string({ error: "Tên thú cưng phải là chuỗi" })
            .trim()
            .min(1, "Tên thú cưng không được để trống")
            .max(100, "Tên thú cưng tối đa 100 ký tự"),
        weight: z.number({ error: "Cân nặng phải là số" })
            .positive("Cân nặng phải lớn hơn 0")
            .max(9999.99, "Cân nặng vượt giới hạn lưu trữ")
            .refine((value) => Number(value.toFixed(2)) === value,
                "Cân nặng có tối đa 2 chữ số thập phân"),
    }),
});

const app = express();
app.use(express.json());

app.post("/test/pets/:id", validate(testSchema), (req, res) => {
    return sendSuccess(res, {
        message: "Dữ liệu hợp lệ",
        data: req.validated,
    });
});

app.use(errorHandler);

export default app;
