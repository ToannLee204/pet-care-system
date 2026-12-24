import { z } from "zod";

export const phoneSchema = z
    .string({ error: "Số điện thoại phải là chuỗi" })
    .transform((value) =>
        value.replace(/[\s.-]/g, "").replace(/^\+84/, "0")
    )
    .pipe(
        z.string().regex(/^0\d{9,10}$/, {
            error: "Số điện thoại phải bắt đầu bằng 0 và có 10 hoặc 11 chữ số",
        })
    );