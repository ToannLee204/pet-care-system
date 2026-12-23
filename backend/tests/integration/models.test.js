import {
  sequelize,
  User,
  Customer,
  Employee,
  PetType,
  Breed,
  Pet,
} from "../../src/models/index.js";

const testModels = async () => {
  try {
    // 1. Kiểm tra kết nối database
    await sequelize.authenticate();

    console.log("Database connection successful");

    // 2. Kiểm tra các Model
    const models = [
      User,
      Customer,
      Employee,
      PetType,
      Breed,
      Pet,
    ];

    for (const model of models) {
      await model.findOne();

      console.log(`[PASS] ${model.name} model`);
    }

    // 3. Kiểm tra quan hệ User - Customer - Employee
    await User.findOne({
      include: [
        {
          model: Customer,
          as: "customer",
        },
        {
          model: Employee,
          as: "employee",
        },
      ],
    });

    console.log("[PASS] User associations");

    // 4. Kiểm tra quan hệ Customer - User - Pet
    await Customer.findOne({
      include: [
        {
          model: User,
          as: "user",
        },
        {
          model: Pet,
          as: "pets",
        },
      ],
    });

    console.log("[PASS] Customer associations");

    // 5. Kiểm tra quan hệ Employee - User
    await Employee.findOne({
      include: [
        {
          model: User,
          as: "user",
        },
      ],
    });

    console.log("[PASS] Employee associations");

    // 6. Kiểm tra quan hệ PetType - Breed
    await PetType.findOne({
      include: [
        {
          model: Breed,
          as: "breeds",
        },
      ],
    });

    console.log("[PASS] PetType associations");

    // 7. Kiểm tra quan hệ Breed - PetType - Pet
    await Breed.findOne({
      include: [
        {
          model: PetType,
          as: "petType",
        },
        {
          model: Pet,
          as: "pets",
        },
      ],
    });

    console.log("[PASS] Breed associations");

    // 8. Kiểm tra quan hệ Pet - Customer - Breed - PetType
    await Pet.findOne({
      include: [
        {
          model: Customer,
          as: "customer",
        },
        {
          model: Breed,
          as: "breed",
          include: [
            {
              model: PetType,
              as: "petType",
            },
          ],
        },
      ],
    });

    console.log("[PASS] Pet associations");

    console.log("All model tests passed");
  } catch (error) {
    console.error("[FAIL] Model test failed");
    console.error(error);

    process.exitCode = 1;
  } finally {
    await sequelize.close();

    console.log("Database connection closed");
  }
};

testModels();