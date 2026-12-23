import assert from "node:assert/strict";

import {
  sequelize,
  ServicePrice,
  ComboService,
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

// Chạy toàn bộ kiểm tra
const runTests = async () => {
  try {
    console.log("Starting model tests\n");

    await testDatabaseConnection();
    await testModels();
    await testAssociations();
    await testServicePriceValidation();
    await testComboValidation();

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