import sequelize from "../config/database.js";

import User from "./user.model.js";
import Customer from "./customer.model.js";
import Employee from "./employee.model.js";

import PetType from "./pet-type.model.js";
import Breed from "./breed.model.js";
import Pet from "./pet.model.js";

// ==========================================
// USER - CUSTOMER
// ==========================================

User.hasOne(Customer, {
  foreignKey: "userId",
  as: "customer",
});

Customer.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// ==========================================
// USER - EMPLOYEE
// ==========================================

User.hasOne(Employee, {
  foreignKey: "userId",
  as: "employee",
});

Employee.belongsTo(User, {
  foreignKey: "userId",
  as: "user",
});

// ==========================================
// PET TYPE - BREED
// ==========================================

PetType.hasMany(Breed, {
  foreignKey: "petTypeId",
  as: "breeds",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Breed.belongsTo(PetType, {
  foreignKey: "petTypeId",
  as: "petType",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// CUSTOMER - PET
// ==========================================

Customer.hasMany(Pet, {
  foreignKey: "customerId",
  as: "pets",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Pet.belongsTo(Customer, {
  foreignKey: "customerId",
  as: "customer",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// BREED - PET
// ==========================================

Breed.hasMany(Pet, {
  foreignKey: "breedId",
  as: "pets",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Pet.belongsTo(Breed, {
  foreignKey: "breedId",
  as: "breed",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// EXPORT MODELS
// ==========================================

export {
  sequelize,
  User,
  Customer,
  Employee,
  PetType,
  Breed,
  Pet,
};