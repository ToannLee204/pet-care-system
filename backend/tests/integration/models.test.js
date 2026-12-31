import assert from "node:assert/strict";

import {
  sequelize,
  ServicePrice,
  ComboService,
  Shift,
  EmployeeSchedule,
  Appointment,
  AppointmentDetail,
  ReservedSlot,
  AppointmentHistory,
  CareRecord,
  CareImage,
  Invoice,
  Payment,
  PaymentTransaction,
  Review,
} from "../../src/models/index.js";
import { PAYMENT_TRANSACTION_STATUSES } from "../../src/constants/payment.constant.js";

// Kiểm tra kết nối database
const testDatabaseConnection = async () => {
  await sequelize.authenticate();

  console.log("[PASS] Database connection");
};

// Kiểm tra truy vấn từng Model
const testModels = async () => {
  const models = Object.values(sequelize.models);

  console.log("\nTesting models");

  for (const model of models) {
    await model.findOne();

    console.log(`[PASS] ${model.name} model`);
  }

  console.log(`Total models tested: ${models.length}`);
};

// Kiểm tra toàn bộ quan hệ giữa các Model
const testAssociations = async () => {
  const models = Object.values(sequelize.models);

  let totalAssociations = 0;

  console.log("\nTesting associations");

  for (const model of models) {
    const associations = Object.values(model.associations);

    for (const association of associations) {
      await model.findOne({
        include: [
          {
            association: association.as,
            required: false,
          },
        ],
      });

      console.log(
        `[PASS] ${model.name}.${association.as}`
      );

      totalAssociations++;
    }
  }

  assert.equal(totalAssociations, 72);
  console.log(
    `Total associations tested: ${totalAssociations}`
  );
};

// Kiểm tra validation của bảng giá
const testServicePriceValidation = async () => {
  console.log("\nTesting service price validations");

  const validData = {
    serviceId: 1,
    petTypeId: 1,
    furType: "SHORT",
    minWeight: 0,
    maxWeight: 5,
    price: 100000,
    duration: 30,
  };

  // Kiểm tra dữ liệu hợp lệ
  const validPrice = ServicePrice.build(validData);

  await validPrice.validate();

  console.log("[PASS] Valid service price");

  // Kiểm tra khoảng cân nặng không hợp lệ
  const invalidWeight = ServicePrice.build({
    ...validData,
    minWeight: 10,
    maxWeight: 5,
  });

  await assert.rejects(
    () => invalidWeight.validate(),
    /Maximum weight must be greater than minimum weight/
  );

  console.log("[PASS] Invalid weight range rejected");

  // Kiểm tra thời lượng không chia hết cho 15
  const invalidDuration = ServicePrice.build({
    ...validData,
    duration: 40,
  });

  await assert.rejects(
    () => invalidDuration.validate(),
    /Duration must be a multiple of 15 minutes/
  );

  console.log("[PASS] Invalid duration rejected");

  // Kiểm tra giá âm
  const invalidPrice = ServicePrice.build({
    ...validData,
    price: -100000,
  });

  await assert.rejects(
    () => invalidPrice.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "price"
      ) === true
  );

  console.log("[PASS] Negative price rejected");
};

// Kiểm tra validation của combo
const testComboValidation = async () => {
  console.log("\nTesting combo validations");

  const invalidCombo = ComboService.build({
    comboId: 1,
    serviceId: 1,
  });

  await assert.rejects(
    () => invalidCombo.validate(),
    /A combo cannot contain itself/
  );

  console.log("[PASS] Self-referencing combo rejected");
};



// Kiểm tra validation của ca làm việc
const testShiftValidation = async () => {
  console.log("\nTesting shift validations");

  const validData = {
    name: "Morning Shift",
    startTime: "08:00:00",
    endTime: "12:00:00",
  };

  // Kiểm tra ca làm việc hợp lệ
  const validShift = Shift.build(validData);

  await validShift.validate();

  console.log("[PASS] Valid shift");

  // Kiểm tra giờ bắt đầu không đúng khung 15 phút
  const invalidStartTime = Shift.build({
    ...validData,
    startTime: "08:10:00",
  });

  await assert.rejects(
    () => invalidStartTime.validate(),
    /Start time must follow 15-minute intervals/
  );

  console.log("[PASS] Invalid start time rejected");

  // Kiểm tra giờ kết thúc không đúng khung 15 phút
  const invalidEndTime = Shift.build({
    ...validData,
    endTime: "12:20:00",
  });

  await assert.rejects(
    () => invalidEndTime.validate(),
    /End time must follow 15-minute intervals/
  );

  console.log("[PASS] Invalid end time rejected");

  // Kiểm tra giờ bắt đầu lớn hơn giờ kết thúc
  const invalidRange = Shift.build({
    ...validData,
    startTime: "17:00:00",
    endTime: "08:00:00",
  });

  await assert.rejects(
    () => invalidRange.validate(),
    /End time must be greater than start time/
  );

  console.log("[PASS] Invalid shift range rejected");

  // Kiểm tra giờ bắt đầu bằng giờ kết thúc
  const equalTime = Shift.build({
    ...validData,
    startTime: "08:00:00",
    endTime: "08:00:00",
  });

  await assert.rejects(
    () => equalTime.validate(),
    /End time must be greater than start time/
  );

  console.log("[PASS] Equal shift times rejected");
};

// Kiểm tra validation của lịch làm việc
const testEmployeeScheduleValidation = async () => {
  console.log("\nTesting employee schedule validations");

  const validData = {
    employeeId: 1,
    shiftId: 1,
    workDate: "2026-12-25",
  };

  // Kiểm tra lịch làm việc hợp lệ
  const validSchedule = EmployeeSchedule.build(
    validData
  );

  await validSchedule.validate();

  console.log("[PASS] Valid employee schedule");

  // Kiểm tra trạng thái mặc định
  assert.equal(validSchedule.status, "WORKING");

  console.log("[PASS] Default schedule status");

  // Kiểm tra thiếu nhân viên
  const missingEmployee = EmployeeSchedule.build({
    ...validData,
    employeeId: null,
  });

  await assert.rejects(
    () => missingEmployee.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "employeeId"
      ) === true
  );

  console.log("[PASS] Missing employee rejected");

  // Kiểm tra thiếu ca làm việc
  const missingShift = EmployeeSchedule.build({
    ...validData,
    shiftId: null,
  });

  await assert.rejects(
    () => missingShift.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "shiftId"
      ) === true
  );

  console.log("[PASS] Missing shift rejected");

  // Kiểm tra thiếu ngày làm việc
  const missingWorkDate = EmployeeSchedule.build({
    ...validData,
    workDate: null,
  });

  await assert.rejects(
    () => missingWorkDate.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "workDate"
      ) === true
  );

  console.log("[PASS] Missing work date rejected");
};

// Kiểm tra validation của lịch hẹn
const testAppointmentValidation = async () => {
  console.log("\nTesting appointment validations");

  const validData = {
    appointmentCode: "LH000001",
    customerId: 1,
    petId: 1,
    employeeId: 1,
    createdBy: 1,
    startTime: new Date("2026-12-25T09:00:00+07:00"),
    endTime: new Date("2026-12-25T10:30:00+07:00"),
    totalDuration: 90,
    weight: 4.5,
    furType: "LONG",
    estimatedPrice: 200000,
    totalPrice: 200000,
  };

  // Kiểm tra lịch hẹn hợp lệ
  const validAppointment = Appointment.build(validData);

  await validAppointment.validate();

  console.log("[PASS] Valid appointment");

  // Kiểm tra trạng thái mặc định
  assert.equal(validAppointment.status, "PENDING");

  console.log("[PASS] Default appointment status");

  // Kiểm tra nguồn đặt lịch mặc định
  assert.equal(validAppointment.bookingSource, "ONLINE");

  console.log("[PASS] Default booking source");

  // Kiểm tra thời gian kết thúc không hợp lệ
  const invalidTime = Appointment.build({
    ...validData,
    endTime: new Date("2026-12-25T08:00:00+07:00"),
  });

  await assert.rejects(
    () => invalidTime.validate(),
    /End time must be greater than start time/
  );

  console.log("[PASS] Invalid appointment time rejected");

  // Kiểm tra tổng thời lượng không khớp
  const invalidDuration = Appointment.build({
    ...validData,
    totalDuration: 60,
  });

  await assert.rejects(
    () => invalidDuration.validate(),
    /Appointment duration does not match time range/
  );

  console.log("[PASS] Incorrect duration rejected");

  // Kiểm tra trạng thái không hợp lệ
  const invalidStatus = Appointment.build({
    ...validData,
    status: "INVALID",
  });

  await assert.rejects(
    () => invalidStatus.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "status"
      ) === true
  );

  console.log("[PASS] Invalid appointment status rejected");

  // Kiểm tra giá âm
  const negativePrice = Appointment.build({
    ...validData,
    totalPrice: -100000,
  });

  await assert.rejects(
    () => negativePrice.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "totalPrice"
      ) === true
  );

  console.log("[PASS] Negative total price rejected");
};

// Kiểm tra validation của chi tiết lịch hẹn
const testAppointmentDetailValidation = async () => {
  console.log("\nTesting appointment detail validations");

  const validData = {
    appointmentId: 1,
    serviceId: 1,
    serviceName: "Pet Bath",
    price: 150000,
    duration: 45,
    addedBy: 1,
  };

  // Kiểm tra chi tiết hợp lệ
  const validDetail = AppointmentDetail.build(validData);

  await validDetail.validate();

  console.log("[PASS] Valid appointment detail");

  // Kiểm tra loại dịch vụ mặc định
  assert.equal(validDetail.detailType, "ORIGINAL");

  console.log("[PASS] Default detail type");

  // Kiểm tra dịch vụ phát sinh chưa được xác nhận
  const unapprovedDetail = AppointmentDetail.build({
    ...validData,
    detailType: "ADDITIONAL",
    customerApprovedAt: null,
  });

  await assert.rejects(
    () => unapprovedDetail.validate(),
    /Additional service requires customer approval/
  );

  console.log("[PASS] Unapproved additional service rejected");

  // Kiểm tra dịch vụ phát sinh đã được xác nhận
  const approvedDetail = AppointmentDetail.build({
    ...validData,
    detailType: "ADDITIONAL",
    customerApprovedAt: new Date(),
  });

  await approvedDetail.validate();

  console.log("[PASS] Approved additional service");

  // Kiểm tra thời lượng không hợp lệ
  const invalidDuration = AppointmentDetail.build({
    ...validData,
    duration: 40,
  });

  await assert.rejects(
    () => invalidDuration.validate(),
    /Duration must be a multiple of 15 minutes/
  );

  console.log("[PASS] Invalid detail duration rejected");
};

// Kiểm tra validation của khung giờ
const testReservedSlotValidation = async () => {
  console.log("\nTesting reserved slot validations");

  const validData = {
    appointmentId: 1,
    employeeId: 1,
    petId: 1,
    slotTime: new Date("2026-12-25T09:15:00+07:00"),
  };

  // Kiểm tra khung giờ hợp lệ
  const validSlot = ReservedSlot.build(validData);

  await validSlot.validate();

  console.log("[PASS] Valid reserved slot");

  // Kiểm tra khung giờ sai phút
  const invalidMinute = ReservedSlot.build({
    ...validData,
    slotTime: new Date("2026-12-25T09:10:00+07:00"),
  });

  await assert.rejects(
    () => invalidMinute.validate(),
    /Slot time must follow 15-minute intervals/
  );

  console.log("[PASS] Invalid slot minute rejected");

  // Kiểm tra khung giờ sai giây
  const invalidSecond = ReservedSlot.build({
    ...validData,
    slotTime: new Date("2026-12-25T09:15:30+07:00"),
  });

  await assert.rejects(
    () => invalidSecond.validate(),
    /Slot time must follow 15-minute intervals/
  );

  console.log("[PASS] Invalid slot second rejected");
};

// Kiểm tra validation của lịch sử lịch hẹn
const testAppointmentHistoryValidation = async () => {
  console.log("\nTesting appointment history validations");

  const validData = {
    appointmentId: 1,
    changedBy: 1,
    action: "CREATED",
    oldStatus: null,
    newStatus: "PENDING",
  };

  // Kiểm tra lịch sử hợp lệ
  const validHistory = AppointmentHistory.build(validData);

  await validHistory.validate();

  console.log("[PASS] Valid appointment history");

  // Kiểm tra lịch sử do hệ thống tạo
  const systemHistory = AppointmentHistory.build({
    ...validData,
    changedBy: null,
    action: "EXPIRED",
    oldStatus: "PENDING",
    newStatus: "CANCELLED",
  });

  await systemHistory.validate();

  console.log("[PASS] System-generated history");

  // Kiểm tra trạng thái không hợp lệ
  const invalidStatus = AppointmentHistory.build({
    ...validData,
    newStatus: "INVALID",
  });

  await assert.rejects(
    () => invalidStatus.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "newStatus"
      ) === true
  );

  console.log("[PASS] Invalid history status rejected");
};

// Kiểm tra validation của nhật ký chăm sóc
const testCareRecordValidation = async () => {
  console.log("\nTesting care record validations");

  const validData = {
    appointmentId: 1,
    employeeId: 1,
    content: "Pet bathing completed",
  };

  // Kiểm tra nhật ký hợp lệ
  const validRecord = CareRecord.build(validData);

  await validRecord.validate();

  console.log("[PASS] Valid care record");

  // Kiểm tra quyền hiển thị mặc định
  assert.equal(validRecord.isPublic, false);

  console.log("[PASS] Default care record visibility");

  // Kiểm tra nhật ký được chia sẻ
  const publicRecord = CareRecord.build({
    ...validData,
    isPublic: true,
  });

  await publicRecord.validate();

  assert.equal(publicRecord.isPublic, true);

  console.log("[PASS] Public care record");

  // Kiểm tra nội dung rỗng
  const emptyContent = CareRecord.build({
    ...validData,
    content: "",
  });

  await assert.rejects(
    () => emptyContent.validate(),
    /Care record content cannot be empty/
  );

  console.log("[PASS] Empty care record content rejected");

  // Kiểm tra nội dung chỉ chứa khoảng trắng
  const blankContent = CareRecord.build({
    ...validData,
    content: "     ",
  });

  await assert.rejects(
    () => blankContent.validate(),
    /Care record content cannot be empty/
  );

  console.log("[PASS] Blank care record content rejected");

  // Kiểm tra thiếu lịch hẹn
  const missingAppointment = CareRecord.build({
    ...validData,
    appointmentId: null,
  });

  await assert.rejects(
    () => missingAppointment.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "appointmentId"
      ) === true
  );

  console.log("[PASS] Missing appointment rejected");

  // Kiểm tra thiếu nhân viên
  const missingEmployee = CareRecord.build({
    ...validData,
    employeeId: null,
  });

  await assert.rejects(
    () => missingEmployee.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "employeeId"
      ) === true
  );

  console.log("[PASS] Missing employee rejected");
};

// Kiểm tra validation của hình ảnh chăm sóc
const testCareImageValidation = async () => {
  console.log("\nTesting care image validations");

  const validData = {
    careRecordId: 1,
    imageUrl: "uploads/care/test-image.jpg",
    imageType: "BEFORE",
  };

  // Kiểm tra các loại hình ảnh hợp lệ
  const imageTypes = [
    "BEFORE",
    "DURING",
    "AFTER",
  ];

  for (const imageType of imageTypes) {
    const image = CareImage.build({
      ...validData,
      imageType,
    });

    await image.validate();

    console.log(`[PASS] Valid image type: ${imageType}`);
  }

  // Kiểm tra loại hình ảnh không hợp lệ
  const invalidType = CareImage.build({
    ...validData,
    imageType: "INVALID",
  });

  await assert.rejects(
    () => invalidType.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "imageType"
      ) === true
  );

  console.log("[PASS] Invalid image type rejected");

  // Kiểm tra đường dẫn ảnh rỗng
  const emptyUrl = CareImage.build({
    ...validData,
    imageUrl: "",
  });

  await assert.rejects(
    () => emptyUrl.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "imageUrl"
      ) === true
  );

  console.log("[PASS] Empty image URL rejected");

  // Kiểm tra đường dẫn vượt quá 500 ký tự
  const longUrl = CareImage.build({
    ...validData,
    imageUrl: "a".repeat(501),
  });

  await assert.rejects(
    () => longUrl.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "imageUrl"
      ) === true
  );

  console.log("[PASS] Oversized image URL rejected");

  // Kiểm tra thiếu nhật ký chăm sóc
  const missingCareRecord = CareImage.build({
    ...validData,
    careRecordId: null,
  });

  await assert.rejects(
    () => missingCareRecord.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "careRecordId"
      ) === true
  );

  console.log("[PASS] Missing care record rejected");
};

// Kiểm tra validation của hóa đơn
const testInvoiceValidation = async () => {
  console.log("\nTesting invoice validations");

  const validData = {
    invoiceCode: "HD000001",
    appointmentId: 1,
    totalAmount: 280000,
    createdBy: 1,
  };

  // Kiểm tra hóa đơn hợp lệ
  const validInvoice = Invoice.build(validData);

  await validInvoice.validate();

  console.log("[PASS] Valid invoice");

  // Kiểm tra trạng thái mặc định
  assert.equal(validInvoice.status, "UNPAID");

  console.log("[PASS] Default invoice status");

  // Kiểm tra số tiền âm
  const negativeAmount = Invoice.build({
    ...validData,
    totalAmount: -100000,
  });

  await assert.rejects(
    () => negativeAmount.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "totalAmount"
      ) === true
  );

  console.log("[PASS] Negative invoice amount rejected");

  // Kiểm tra thiếu mã hóa đơn
  const missingCode = Invoice.build({
    ...validData,
    invoiceCode: null,
  });

  await assert.rejects(
    () => missingCode.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "invoiceCode"
      ) === true
  );

  console.log("[PASS] Missing invoice code rejected");

  // Kiểm tra trạng thái không hợp lệ
  const invalidStatus = Invoice.build({
    ...validData,
    status: "INVALID",
  });

  await assert.rejects(
    () => invalidStatus.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "status"
      ) === true
  );

  console.log("[PASS] Invalid invoice status rejected");
};

// Kiểm tra validation của thanh toán
const testPaymentValidation = async () => {
  console.log("\nTesting payment validations");

  const validData = {
    invoiceId: 1,
    paymentMethod: "CASH",
    amount: 280000,
    confirmedBy: 1,
  };

  // Kiểm tra thanh toán tiền mặt
  const cashPayment = Payment.build(validData);

  await cashPayment.validate();

  console.log("[PASS] Valid cash payment");

  // Kiểm tra thời gian thanh toán mặc định
  assert.ok(cashPayment.paidAt instanceof Date);

  console.log("[PASS] Default payment time");

  // Kiểm tra thanh toán chuyển khoản
  const bankPayment = Payment.build({
    ...validData,
    paymentMethod: "BANK_TRANSFER",
    transactionCode: "GD000001",
  });

  await bankPayment.validate();

  console.log("[PASS] Valid bank transfer payment");

  // Kiểm tra phương thức thanh toán không hợp lệ
  const invalidMethod = Payment.build({
    ...validData,
    paymentMethod: "INVALID",
  });

  await assert.rejects(
    () => invalidMethod.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "paymentMethod"
      ) === true
  );

  console.log("[PASS] Invalid payment method rejected");

  // Kiểm tra số tiền âm
  const negativeAmount = Payment.build({
    ...validData,
    amount: -50000,
  });

  await assert.rejects(
    () => negativeAmount.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "amount"
      ) === true
  );

  console.log("[PASS] Negative payment amount rejected");

  // Kiểm tra thiếu hóa đơn
  const missingInvoice = Payment.build({
    ...validData,
    invoiceId: null,
  });

  await assert.rejects(
    () => missingInvoice.validate(),
    (error) =>
      error.errors?.some(
        (item) => item.path === "invoiceId"
      ) === true
  );

  console.log("[PASS] Missing invoice rejected");
};

// Kiểm tra validation của đánh giá
const testReviewValidation = async () => {
  console.log("\nTesting review validations");

  const validData = {
    appointmentId: 1,
    createdBy: 1,
    rating: 5,
    comment: "Excellent service",
  };

  // Kiểm tra đánh giá hợp lệ
  const validReview = Review.build(validData);

  await validReview.validate();

  console.log("[PASS] Valid review");

  // Kiểm tra trạng thái hiển thị mặc định
  assert.equal(validReview.isVisible, true);

  console.log("[PASS] Default review visibility");

  // Kiểm tra các mức đánh giá hợp lệ
  for (let rating = 1; rating <= 5; rating++) {
    const review = Review.build({
      ...validData,
      rating,
    });

    await review.validate();

    console.log(`[PASS] Valid rating: ${rating}`);
  }

  // Kiểm tra các mức đánh giá không hợp lệ
  const invalidRatings = [0, -1, 6, 10, 4.5];

  for (const rating of invalidRatings) {
    const review = Review.build({
      ...validData,
      rating,
    });

    await assert.rejects(
      () => review.validate(),
      (error) =>
        error.errors?.some(
          (item) => item.path === "rating"
        ) === true
    );

    console.log(`[PASS] Invalid rating rejected: ${rating}`);
  }

  // Kiểm tra đánh giá không có nhận xét
  const noComment = Review.build({
    ...validData,
    comment: null,
  });

  await noComment.validate();

  console.log("[PASS] Review without comment");

  // Kiểm tra đánh giá có phản hồi
  const repliedReview = Review.build({
    ...validData,
    reply: "Thank you for your feedback",
    repliedBy: 2,
    repliedAt: new Date(),
  });

  await repliedReview.validate();

  console.log("[PASS] Review with reply");
};

// Kiểm tra giao dịch và giới hạn số tiền của cả ba model.
const testPaymentTransactionValidation = async () => {
  const data = {
    invoiceId: 1,
    txnRef: "TEST001",
    amount: 100000,
    expiresAt: new Date(Date.now() + 900000),
  };
  assert.equal(PaymentTransaction.build(data).status, "PENDING");
  const statuses = Object.values(PAYMENT_TRANSACTION_STATUSES);
  assert.equal(statuses.length, 6);
  for (const status of statuses) {
    await PaymentTransaction.build({ ...data, status }).validate();
  }
  for (const [field, values] of Object.entries({
    status: ["INVALID", ""],
    txnRef: [null, "", "ABC-@", "x".repeat(101)],
    expiresAt: [null],
  })) {
    for (const value of values) {
      await assert.rejects(
        PaymentTransaction.build({ ...data, [field]: value }).validate(),
        (error) => error.errors.some((item) => item.path === field)
      );
    }
  }

  const cash = { invoiceId: 1, paymentMethod: "CASH", confirmedBy: 1 };
  const invoice = { invoiceCode: "HD1", appointmentId: 1, createdBy: 1 };
  for (const [model, base, field] of [
    [Payment, cash, "amount"],
    [PaymentTransaction, data, "amount"],
    [Invoice, invoice, "totalAmount"],
  ]) {
    const validate = (value) => model.build({ ...base, [field]: value }).validate();
    for (const value of [0, 999999999999, "999999999999"]) {
      await validate(value);
    }
    for (const value of [1e12, "1000000000000", -1, 1.5, "", " ", "abc", null]) {
      await assert.rejects(validate(value), (error) =>
        error.errors.some((item) => item.path === field)
      );
    }
  }
  console.log("[PASS] PaymentTransaction and money limits");
};

const testConfirmationGuards = async () => {
  // Kiểm tra trước khi ghi, không phụ thuộc vào ID có thật trong database.
  const payment = Payment.build(
    { id: 1, paymentMethod: "CASH", confirmedBy: 1, transactionCode: null },
    { isNewRecord: false, raw: true }
  );
  payment.set({ paymentMethod: "VNPAY", confirmedBy: null, transactionCode: "VN1" });
  const beforeSave = (fields) => Payment.runHooks("beforeSave", payment, { fields });
  await assert.rejects(beforeSave(["confirmedBy"]), /Phải lưu đầy đủ/);
  await beforeSave(["paymentMethod", "confirmedBy", "transactionCode"]);
  await beforeSave(["note"]);

  const inherited = Object.assign(Object.create({ id: 1 }), { invoiceId: 999 });
  for (const where of [inherited, { id: 1, invoiceId: 2 }, { id: [1, 2] }]) {
    await assert.rejects(
      Payment.update({ confirmedBy: null }, { where }),
      /ID thanh toán hợp lệ/
    );
  }
  for (const option of [{ fields: ["confirmedBy"] }, { hooks: false }, { limit: 0 }]) {
    await assert.rejects(
      Payment.update({ confirmedBy: null }, { where: { id: 1 }, ...option }),
      /Không hỗ trợ tùy chọn/
    );
  }
  console.log("[PASS] Payment confirmation guards");
};

// Kiểm tra danh sách Model đã đăng ký
const testRegisteredModels = () => {
  console.log("\nTesting registered models");

  const expectedModels = [
    "User",
    "Customer",
    "Employee",
    "PetType",
    "Breed",
    "Pet",
    "ServiceCategory",
    "Service",
    "ServicePrice",
    "ComboService",
    "Shift",
    "EmployeeSchedule",
    "Appointment",
    "AppointmentDetail",
    "ReservedSlot",
    "AppointmentHistory",
    "CareRecord",
    "CareImage",
    "Invoice",
    "Payment",
    "PaymentTransaction",
    "Review",
  ];

  const registeredModels = Object.keys(
    sequelize.models
  );

  assert.deepEqual(
    registeredModels.sort(),
    expectedModels.sort(),
    "Registered models do not match expected models"
  );

  console.log(`[PASS] All ${expectedModels.length} models registered`);
};

// Chạy toàn bộ kiểm tra
const runTests = async () => {
  try {
    console.log("Starting model tests\n");

    // Database and model registration
    await testDatabaseConnection();
    testRegisteredModels();

    // Models and associations
    await testModels();
    await testAssociations();

    // Service management
    await testServicePriceValidation();
    await testComboValidation();

    // Employee schedule management
    await testShiftValidation();
    await testEmployeeScheduleValidation();

    // Appointment management
    await testAppointmentValidation();
    await testAppointmentDetailValidation();
    await testReservedSlotValidation();
    await testAppointmentHistoryValidation();

    // Care management
    await testCareRecordValidation();
    await testCareImageValidation();

    // Invoice and payment management
    await testInvoiceValidation();
    await testPaymentValidation();
    await testPaymentTransactionValidation();
    await testConfirmationGuards();

    // Review management
    await testReviewValidation();

    console.log("\nAll model tests passed");
  } catch (error) {
    console.error("\n[FAIL] Model test failed");
    console.error(error);

    process.exitCode = 1;
  } finally {
    await sequelize.close();

    console.log("Database connection closed");
  }
};

runTests();
