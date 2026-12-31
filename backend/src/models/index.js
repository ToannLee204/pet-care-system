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

import Appointment from "./appointment.model.js";
import AppointmentDetail from "./appointment-detail.model.js";
import ReservedSlot from "./reserved-slot.model.js";
import AppointmentHistory from "./appointment-history.model.js";

import CareRecord from "./care-record.model.js";
import CareImage from "./care-image.model.js";

import Invoice from "./invoice.model.js";
import Payment from "./payment.model.js";
import PaymentTransaction from "./payment-transaction.model.js";
import Review from "./review.model.js";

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
// CUSTOMER - APPOINTMENT
// ==========================================

Customer.hasMany(Appointment, {
  foreignKey: "customerId",
  as: "appointments",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Appointment.belongsTo(Customer, {
  foreignKey: "customerId",
  as: "customer",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// PET - APPOINTMENT
// ==========================================

Pet.hasMany(Appointment, {
  foreignKey: "petId",
  as: "appointments",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Appointment.belongsTo(Pet, {
  foreignKey: "petId",
  as: "pet",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// EMPLOYEE - APPOINTMENT
// ==========================================

Employee.hasMany(Appointment, {
  foreignKey: "employeeId",
  as: "appointments",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Appointment.belongsTo(Employee, {
  foreignKey: "employeeId",
  as: "employee",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// REQUESTED EMPLOYEE - APPOINTMENT
// ==========================================

Employee.hasMany(Appointment, {
  foreignKey: "requestedEmployeeId",
  as: "requestedAppointments",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Appointment.belongsTo(Employee, {
  foreignKey: "requestedEmployeeId",
  as: "requestedEmployee",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - APPOINTMENT
// ==========================================

User.hasMany(Appointment, {
  foreignKey: "createdBy",
  as: "createdAppointments",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Appointment.belongsTo(User, {
  foreignKey: "createdBy",
  as: "creator",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// APPOINTMENT - APPOINTMENT DETAIL
// ==========================================

Appointment.hasMany(AppointmentDetail, {
  foreignKey: "appointmentId",
  as: "details",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

AppointmentDetail.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// SERVICE - APPOINTMENT DETAIL
// ==========================================

Service.hasMany(AppointmentDetail, {
  foreignKey: "serviceId",
  as: "appointmentDetails",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

AppointmentDetail.belongsTo(Service, {
  foreignKey: "serviceId",
  as: "service",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - APPOINTMENT DETAIL
// ==========================================

User.hasMany(AppointmentDetail, {
  foreignKey: "addedBy",
  as: "addedAppointmentDetails",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

AppointmentDetail.belongsTo(User, {
  foreignKey: "addedBy",
  as: "addedByUser",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// APPOINTMENT - RESERVED SLOT
// ==========================================

Appointment.hasMany(ReservedSlot, {
  foreignKey: "appointmentId",
  as: "reservedSlots",
  constraints: false,
});

ReservedSlot.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  constraints: false,
});

// ==========================================
// EMPLOYEE - RESERVED SLOT
// ==========================================

Employee.hasMany(ReservedSlot, {
  foreignKey: "employeeId",
  as: "reservedSlots",
  constraints: false,
});

ReservedSlot.belongsTo(Employee, {
  foreignKey: "employeeId",
  as: "employee",
  constraints: false,
});

// ==========================================
// PET - RESERVED SLOT
// ==========================================

Pet.hasMany(ReservedSlot, {
  foreignKey: "petId",
  as: "reservedSlots",
  constraints: false,
});

ReservedSlot.belongsTo(Pet, {
  foreignKey: "petId",
  as: "pet",
  constraints: false,
});

// ==========================================
// APPOINTMENT - APPOINTMENT HISTORY
// ==========================================

Appointment.hasMany(AppointmentHistory, {
  foreignKey: "appointmentId",
  as: "histories",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

AppointmentHistory.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - APPOINTMENT HISTORY
// ==========================================

User.hasMany(AppointmentHistory, {
  foreignKey: "changedBy",
  as: "appointmentHistories",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

AppointmentHistory.belongsTo(User, {
  foreignKey: "changedBy",
  as: "changedByUser",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// APPOINTMENT - CARE RECORD
// ==========================================

Appointment.hasMany(CareRecord, {
  foreignKey: "appointmentId",
  as: "careRecords",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

CareRecord.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// EMPLOYEE - CARE RECORD
// ==========================================

Employee.hasMany(CareRecord, {
  foreignKey: "employeeId",
  as: "careRecords",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

CareRecord.belongsTo(Employee, {
  foreignKey: "employeeId",
  as: "employee",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// CARE RECORD - CARE IMAGE
// ==========================================

CareRecord.hasMany(CareImage, {
  foreignKey: "careRecordId",
  as: "images",
  onUpdate: "CASCADE",
  onDelete: "CASCADE",
});

CareImage.belongsTo(CareRecord, {
  foreignKey: "careRecordId",
  as: "careRecord",
  onUpdate: "CASCADE",
  onDelete: "CASCADE",
});

// ==========================================
// APPOINTMENT - INVOICE
// ==========================================

Appointment.hasOne(Invoice, {
  foreignKey: "appointmentId",
  as: "invoice",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Invoice.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - INVOICE
// ==========================================

User.hasMany(Invoice, {
  foreignKey: "createdBy",
  as: "createdInvoices",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Invoice.belongsTo(User, {
  foreignKey: "createdBy",
  as: "creator",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// INVOICE - PAYMENT
// ==========================================

Invoice.hasOne(Payment, {
  foreignKey: "invoiceId",
  as: "payment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Payment.belongsTo(Invoice, {
  foreignKey: "invoiceId",
  as: "invoice",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});


// ============================================================
// QUAN HỆ GIỮA HÓA ĐƠN VÀ GIAO DỊCH THANH TOÁN
// ============================================================

// Một hóa đơn có thể có nhiều lần thử thanh toán trực tuyến
Invoice.hasMany(PaymentTransaction, {
    as: "paymentTransactions",

    foreignKey: "invoiceId",

    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// Mỗi giao dịch thanh toán thuộc về một hóa đơn
PaymentTransaction.belongsTo(Invoice, {
    as: "invoice",

    foreignKey: "invoiceId",

    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// ==========================================
// USER - PAYMENT
// ==========================================

// Một tài khoản có thể xác nhận nhiều khoản thanh toán
User.hasMany(Payment, {
    as: "confirmedPayments",

    foreignKey: {
        name: "confirmedBy",
        allowNull: true,
    },

    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// Khoản thanh toán thủ công thuộc về tài khoản xác nhận
Payment.belongsTo(User, {
    as: "confirmedByUser",

    foreignKey: {
        name: "confirmedBy",
        allowNull: true,
    },

    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// ==========================================
// APPOINTMENT - REVIEW
// ==========================================

Appointment.hasOne(Review, {
  foreignKey: "appointmentId",
  as: "review",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Review.belongsTo(Appointment, {
  foreignKey: "appointmentId",
  as: "appointment",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - REVIEW
// ==========================================

User.hasMany(Review, {
  foreignKey: "createdBy",
  as: "reviews",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Review.belongsTo(User, {
  foreignKey: "createdBy",
  as: "author",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// USER - REVIEW REPLY
// ==========================================

User.hasMany(Review, {
  foreignKey: "repliedBy",
  as: "repliedReviews",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

Review.belongsTo(User, {
  foreignKey: "repliedBy",
  as: "repliedByUser",
  onUpdate: "CASCADE",
  onDelete: "RESTRICT",
});

// ==========================================
// EXPORT MODELS
// ==========================================

export {
  sequelize,

  // User management
  User,
  Customer,
  Employee,

  // Pet management
  PetType,
  Breed,
  Pet,

  // Service management
  ServiceCategory,
  Service,
  ServicePrice,
  ComboService,

  // Employee schedule management
  Shift,
  EmployeeSchedule,

  // Appointment management
  Appointment,
  AppointmentDetail,
  ReservedSlot,
  AppointmentHistory,

  // Care management
  CareRecord,
  CareImage,

  // Invoice and payment management
  Invoice,
  Payment,
  PaymentTransaction,
  // Review management
  Review,
};