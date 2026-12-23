import sequelize from "../config/database.js";

// ==================== IMPORT MODELS ====================

import User from "./user.model.js";
import Customer from "./customer.model.js";
import Employee from "./employee.model.js";

// ==================== USER - CUSTOMER ====================

User.hasOne(Customer, {
    foreignKey: "userId",
    as: "customer",
    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

Customer.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// ==================== USER - EMPLOYEE ====================

User.hasOne(Employee, {
    foreignKey: "userId",
    as: "employee",
    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

Employee.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
    onUpdate: "CASCADE",
    onDelete: "RESTRICT",
});

// ==================== EXPORT MODELS ====================

export {
    sequelize,
    User,
    Customer,
    Employee,
};