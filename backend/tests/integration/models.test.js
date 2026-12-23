import assert from "node:assert/strict";

import {
  sequelize,
  ServicePrice,
  ComboService,
  Shift,
  EmployeeSchedule,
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