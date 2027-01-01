import express from "express";
import { sendSuccess } from "../utils/api-response.util.js";
import authRoutes from "../modules/auth/auth.route.js";
import userRoutes from "../modules/user/user.route.js";
import customerRoutes from "../modules/customer/customer.route.js";
import employeeRoutes from "../modules/employee/employee.route.js";
import petTypeRoutes from "../modules/pet-type/pet-type.route.js";
import breedRoutes from "../modules/breed/breed.route.js";
import petRoutes from "../modules/pet/pet.route.js";
import serviceCategoryRoutes from "../modules/service-category/service-category.route.js";
import serviceRoutes from "../modules/service/service.route.js";
import servicePriceRoutes from "../modules/service-price/service-price.route.js";
import publicRoutes from "../modules/public/public.route.js";
import shiftRoutes from "../modules/shift/shift.route.js";
import employeeScheduleRoutes from "../modules/employee-schedule/employee-schedule.route.js";
import appointmentRoutes from "../modules/appointment/appointment.route.js";
import invoiceRoutes from "../modules/invoice/invoice.route.js";
import paymentRoutes from "../modules/payment/payment.route.js";
import reviewRoutes from "../modules/review/review.route.js";
const router = express.Router();

router.get("/health", (req, res) => {
  return sendSuccess(res, {
    message: "Pet Care API đang hoạt động",
    data: {
      status: "OK",
    },
  });
});
// Authentication Routes
router.use("/auth", authRoutes);
// Quản lý tài khoản
router.use("/users", userRoutes);
// Quản lý khách hàng
router.use("/customers", customerRoutes);
// Đăng ký các API quản lý nhân viên
router.use("/employees", employeeRoutes);
// Đăng ký các API quản lý loại thú cưng
router.use("/pet-types", petTypeRoutes);
// Đăng ký các API quản lý giống thú cưng
router.use("/breeds", breedRoutes);
// Đăng ký các API quản lý hồ sơ thú cưng
router.use("/pets", petRoutes);
// Các API công khai dành cho khách truy cập website
router.use("/public", publicRoutes);
// Quản lý danh mục dịch vụ.
router.use("/service-categories",serviceCategoryRoutes);
// Quản lý dịch vụ đơn và combo.
router.use("/services",serviceRoutes);
// Quản lý mức giá và thời lượng dịch vụ
router.use("/service-prices", servicePriceRoutes);
// Quản lý ca làm việc
router.use("/shifts", shiftRoutes);
// Quản lý phân ca và lịch làm việc của nhân viên
router.use("/employee-schedules", employeeScheduleRoutes);
// Quản lý lịch hẹn và đặt lịch chăm sóc thú cưng.
router.use("/appointments", appointmentRoutes);
// Quản lý hóa đơn dịch vụ chăm sóc thú cưng
router.use("/invoices", invoiceRoutes);
// Quản lý thanh toán và tiếp nhận kết quả VNPay
router.use("/payments", paymentRoutes);
// Quản lý đánh giá và phản hồi
router.use("/reviews", reviewRoutes);

export default router;