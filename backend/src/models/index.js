import sequelize from "../config/database.js";

import User from "./user.model.js";
import Customer from "./customer.model.js";
import Employee from "./employee.model.js";

import PetType from "./pet-type.model.js";
import Breed from "./breed.model.js";
import Pet from "./pet.model.js";

import ServiceCategory from "./service-category.model.js";
import Service from "./service.model.js";
import ServicePrice from "./service-price.model.js";
import ComboService from "./combo-service.model.js";

import Shift from "./shift.model.js";
import EmployeeSchedule from "./employee-schedule.model.js";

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
// SERVICE CATEGORY - SERVICE
// ==========================================

ServiceCategory.hasMany(Service, {
  foreignKey: "categoryId",
  as: "services",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Service.belongsTo(ServiceCategory, {
  foreignKey: "categoryId",
  as: "category",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// SERVICE - SERVICE PRICE
// ==========================================

Service.hasMany(ServicePrice, {
  foreignKey: "serviceId",
  as: "prices",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

ServicePrice.belongsTo(Service, {
  foreignKey: "serviceId",
  as: "service",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// PET TYPE - SERVICE PRICE
// ==========================================

PetType.hasMany(ServicePrice, {
  foreignKey: "petTypeId",
  as: "servicePrices",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

ServicePrice.belongsTo(PetType, {
  foreignKey: "petTypeId",
  as: "petType",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// SERVICE - COMBO SERVICE
// ==========================================

ComboService.belongsTo(Service, {
  foreignKey: "comboId",
  as: "combo",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

ComboService.belongsTo(Service, {
  foreignKey: "serviceId",
  as: "service",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// SERVICE - SERVICE (MANY TO MANY)
// ==========================================

Service.belongsToMany(Service, {
  through: ComboService,
  foreignKey: "comboId",
  otherKey: "serviceId",
  as: "components",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Service.belongsToMany(Service, {
  through: ComboService,
  foreignKey: "serviceId",
  otherKey: "comboId",
  as: "combos",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// EMPLOYEE - EMPLOYEE SCHEDULE
// ==========================================

Employee.hasMany(EmployeeSchedule, {
  foreignKey: "employeeId",
  as: "schedules",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

EmployeeSchedule.belongsTo(Employee, {
  foreignKey: "employeeId",
  as: "employee",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// SHIFT - EMPLOYEE SCHEDULE
// ==========================================

Shift.hasMany(EmployeeSchedule, {
  foreignKey: "shiftId",
  as: "schedules",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

EmployeeSchedule.belongsTo(Shift, {
  foreignKey: "shiftId",
  as: "shift",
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
  ServiceCategory,
  Service,
  ServicePrice,
  ComboService,
  Shift,
  EmployeeSchedule,
};