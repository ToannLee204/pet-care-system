import { z } from "zod";

/**
 * Validation đăng ký tài khoản
 */
export const registerSchema = z.object({
    body: z.strictObject({
        fullName: z.string({
            error: "Họ và tên không hợp lệ",
        })
            .trim()
            .min(1, "Họ và tên không được để trống")
            .max(100, "Họ và tên tối đa 100 ký tự"),

        email: z.string({
            error: "Email không hợp lệ",
        })
            .trim()
            .toLowerCase()
            .email("Email không đúng định dạng")
            .max(255, "Email tối đa 255 ký tự"),

        phone: z.string({
            error: "Số điện thoại không hợp lệ",
        })
            .trim()
            .transform((value) =>
                value.replace(/[ .-]/g, "").replace(/^\+84/, "0")
            )
            .refine(
                (value) => /^0[1-9]\d{8,9}$/.test(value),
                "Số điện thoại không đúng định dạng"
            ),

        password: z.string({
            error: "Mật khẩu không hợp lệ",
        })
            .min(15, "Mật khẩu phải có ít nhất 15 ký tự")
            .max(128, "Mật khẩu tối đa 128 ký tự"),
    }),
});

/**
 * Validation đăng nhập
 */
export const loginSchema = z.object({
    body: z.strictObject({
        email: z.string({
            error: "Email không hợp lệ",
        })
            .trim()
            .toLowerCase()
            .email("Email không đúng định dạng")
            .max(255, "Email tối đa 255 ký tự"),

        password: z.string({
            error: "Mật khẩu không hợp lệ",
        })
            .min(1, "Mật khẩu không được để trống")
            .max(128, "Mật khẩu tối đa 128 ký tự"),
    }),
});

/**
 * Validation đổi mật khẩu
 */
export const changePasswordSchema = z.object({
    body: z.strictObject({
        currentPassword: z.string({
            error: "Mật khẩu hiện tại không hợp lệ",
        })
            .min(1, "Vui lòng nhập mật khẩu hiện tại")
            .max(128, "Mật khẩu tối đa 128 ký tự"),

        newPassword: z.string({
            error: "Mật khẩu mới không hợp lệ",
        })
            .min(15, "Mật khẩu mới phải có ít nhất 15 ký tự")
            .max(128, "Mật khẩu mới tối đa 128 ký tự"),

        confirmPassword: z.string({
            error: "Xác nhận mật khẩu không hợp lệ",
        })
            .min(1, "Vui lòng xác nhận mật khẩu mới")
            .max(128, "Mật khẩu tối đa 128 ký tự"),
    })
        .refine(
            (data) => data.newPassword !== data.currentPassword,
            {
                message: "Mật khẩu mới phải khác mật khẩu hiện tại",
                path: ["newPassword"],
            }
        )
        .refine(
            (data) => data.newPassword === data.confirmPassword,
            {
                message: "Xác nhận mật khẩu không trùng khớp",
                path: ["confirmPassword"],
            }
        ),
});