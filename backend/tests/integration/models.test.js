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
} from "../../src/models/index.js";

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

// Chạy toàn bộ kiểm tra
const runTests = async () => {
  try {
    console.log("Starting model tests\n");

    await testDatabaseConnection();
    await testModels();
    await testAssociations();

    await testServicePriceValidation();
    await testComboValidation();

    await testShiftValidation();
    await testEmployeeScheduleValidation();

    await testAppointmentValidation();
    await testAppointmentDetailValidation();
    await testReservedSlotValidation();
    await testAppointmentHistoryValidation();

    await testCareRecordValidation();
    await testCareImageValidation();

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